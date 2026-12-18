import { describe, expect, it, vi } from 'vitest';
import { AiService } from '../ai.service';

const job = (id: string) => ({
  id,
  courseId: 'c1',
  documentId: null,
  type: 'GENERATE_LESSONS',
  status: 'QUEUED',
  progress: 0,
  progressLabel: null,
  error: null,
  attempt: 0,
  inputParams: {},
  queuedAt: new Date(),
  startedAt: null,
  finishedAt: null,
});

/**
 * Hai POST song song: cả hai qua bước kiểm ngoài transaction (chưa thấy job nào), lượt sau vào
 * transaction khi lượt trước đã tạo job. Lượt sau phải trả job cũ, không tạo thêm, không trừ hạn mức.
 */
function setup() {
  const recorded: string[] = [];
  const tx = { $executeRaw: vi.fn(async () => 0) };
  const usage = {
    consume: vi.fn(async (_u: string, m: string, work: (tx: unknown) => unknown) => {
      const r = await work(tx);
      recorded.push(m);
      return r;
    }),
  };
  const queue = {
    lessonGenerate: { add: vi.fn(async () => ({})) },
    flashcardGenerate: { add: vi.fn(async () => ({})) },
  };
  const jobs = {
    // Ngoài transaction: chưa thấy; trong transaction (có db = tx): thấy job của lượt trước.
    findPendingGenerate: vi.fn(async (_c: string, _u: string, _p: unknown, db?: unknown) =>
      db === tx ? job('first') : null,
    ),
    create: vi.fn(async () => job('second')),
    lessonInCourse: vi.fn(async () => true),
  };
  const courses = {
    findWritable: vi.fn(async () => ({ id: 'c1', language: 'vi' })),
    findReadable: vi.fn(async () => ({ id: 'c1', language: 'vi' })),
  };
  const documents = {
    countExtractedInCourse: vi.fn(async () => 1),
    findExtractedOwned: vi.fn(async () => ({ id: 'd1' })),
  };
  const lessons = { findOwned: vi.fn(async () => ({ id: 'l1' })) };
  const svc = new AiService(
    usage as never,
    queue as never,
    courses as never,
    documents as never,
    jobs as never,
    {} as never,
  );
  return { svc, recorded, jobs, queue, tx, lessons };
}

describe('AiService chống tạo job trùng khi bấm hai lần cùng lúc', () => {
  it('generateLessons: trả job đang chạy, không tạo job mới, không trừ hạn mức', async () => {
    const { svc, recorded, jobs, queue, tx } = setup();
    const res = await svc.generateLessons('me', 'c1', {} as never);
    expect(res.id).toBe('first');
    expect(jobs.create).not.toHaveBeenCalled();
    expect(recorded).toEqual([]);
    expect(queue.lessonGenerate.add).not.toHaveBeenCalled();
    expect(tx.$executeRaw).toHaveBeenCalled();
  });

  it('generateFlashcards: cũng trả job đang chạy, không trừ hạn mức', async () => {
    const { svc, recorded, jobs, queue } = setup();
    const res = await svc.generateFlashcards('me', 'c1', { lessonId: 'l1', count: 10 } as never);
    expect(res.id).toBe('first');
    expect(jobs.create).not.toHaveBeenCalled();
    expect(recorded).toEqual([]);
    expect(queue.flashcardGenerate.add).not.toHaveBeenCalled();
  });
});
