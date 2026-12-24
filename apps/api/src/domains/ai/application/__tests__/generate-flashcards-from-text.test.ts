import { describe, expect, it, vi } from 'vitest';
import { generateFlashcardsFromTextSchema } from '@learn/contracts';
import { AiService, joinSources } from '../ai.service';

function setup(pending: { id: string } | null = null) {
  const job = {
    id: 'j1',
    courseId: null,
    documentId: null,
    type: 'GENERATE_FLASHCARDS',
    status: 'QUEUED',
    progress: 0,
    progressLabel: null,
    error: null,
    attempt: 0,
    inputParams: {},
    queuedAt: new Date(),
    startedAt: null,
    finishedAt: null,
  };
  const tx = { $executeRaw: vi.fn() };
  const credits = {
    charge: vi.fn(async (_u: string, _m: string, work: (tx: unknown) => unknown) => work(tx)),
  };
  const queue = { flashcardGenerate: { add: vi.fn(async (..._args: unknown[]) => ({})) } };
  const jobs = {
    findPendingGenerate: vi.fn(async () => (pending ? { ...job, ...pending } : null)),
    create: vi.fn(async (..._args: unknown[]) => job),
  };
  const svc = new AiService(
    credits as never,
    queue as never,
    {} as never,
    {} as never,
    jobs as never,
    {} as never,
  );
  return { svc, credits, queue, jobs };
}
const input = { sources: [{ name: 'Unit 1.jpg', text: 'apple: quả táo' }], count: 10 };

describe('tạo thẻ thẳng từ tài liệu', () => {
  it('không cần khoá học: trừ credit FLASHCARDS, job không có courseId, worker nhận đủ chữ', async () => {
    const { svc, credits, queue, jobs } = setup();
    expect((await svc.generateFlashcardsFromText('me', input)).id).toBe('j1');
    expect(credits.charge).toHaveBeenCalledWith('me', 'FLASHCARDS', expect.any(Function));
    expect(jobs.create.mock.calls[0]![0]).toMatchObject({
      courseId: null,
      params: { title: 'Unit 1.jpg', count: 10, sourceHash: expect.any(String) },
    });
    // Nội dung tài liệu không nằm lại trong CSDL.
    expect(JSON.stringify(jobs.create.mock.calls)).not.toContain('quả táo');
    expect(queue.flashcardGenerate.add.mock.calls[0]![1]).toMatchObject({
      courseId: null,
      params: { text: 'apple: quả táo' },
    });
  });

  it('bấm hai lần: trả lượt đang chạy, không trừ credit lần nữa', async () => {
    const { svc, credits } = setup({ id: 'old' });
    expect((await svc.generateFlashcardsFromText('me', input)).id).toBe('old');
    expect(credits.charge).not.toHaveBeenCalled();
  });

  it('nhiều tài liệu dài: tài liệu nào cũng có phần, tổng không vượt giới hạn', () => {
    const text = joinSources(
      [
        { name: 'a', text: 'A'.repeat(20_000) },
        { name: 'b', text: 'ngắn' },
        { name: 'c', text: 'C'.repeat(20_000) },
      ],
      12_000,
    );
    expect(text.length).toBeLessThanOrEqual(12_000);
    expect(text).toContain('ngắn');
    expect(text.match(/A/g)!.length).toBeGreaterThan(5_000);
    expect(text.match(/C/g)!.length).toBeGreaterThan(5_000);
  });

  it('từ chối tài liệu không có chữ', () => {
    const empty = { sources: [{ name: 'a', text: '   ' }] };
    expect(generateFlashcardsFromTextSchema.safeParse(empty).success).toBe(false);
  });
});
