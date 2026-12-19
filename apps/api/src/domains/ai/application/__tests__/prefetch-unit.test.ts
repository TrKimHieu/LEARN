import { describe, expect, it, vi } from 'vitest';
import { AiService } from '../ai.service';

const next = (status: string) => ({
  id: 'u2',
  courseId: 'c1',
  status,
  updatedAt: new Date(1000),
  course: { language: 'vi', ownerId: 'owner' },
});

function setup(unit: ReturnType<typeof next> | null, active = false) {
  const usage = { consume: vi.fn() };
  const queue = { lessonGenerate: { add: vi.fn(async (..._a: unknown[]) => ({})) } };
  const jobs = {
    findNextUnit: vi.fn(async () => unit),
    findActiveUnitJob: vi.fn(async () => (active ? { id: 'old' } : null)),
    create: vi.fn(async (..._a: unknown[]) => ({ id: 'j2' })),
  };
  const svc = new AiService(
    usage as never,
    queue as never,
    {} as never,
    {} as never,
    jobs as never,
    {} as never,
  );
  return { svc, usage, queue, jobs };
}

describe('AiService.prefetchNextUnit: mở bài thì sinh ngầm chương kế tiếp', () => {
  it('chương sau PENDING: tạo job nền, không trừ hạn mức, không push', async () => {
    const { svc, usage, queue, jobs } = setup(next('PENDING'));
    await svc.prefetchNextUnit('u1');
    expect(usage.consume).not.toHaveBeenCalled();
    expect(jobs.create.mock.calls[0]![0]).toMatchObject({
      type: 'GENERATE_UNIT',
      unitId: 'u2',
      requestedById: 'owner',
      idempotencyKey: 'unit:u2:1000',
      params: { background: true, unitId: 'u2' },
    });
    expect(queue.lessonGenerate.add).toHaveBeenCalledTimes(1);
  });

  it('chương sau đã có bài, đang sinh, lỗi, hoặc không có: không làm gì', async () => {
    for (const unit of [next('READY'), next('GENERATING'), next('FAILED'), null]) {
      const { svc, jobs } = setup(unit);
      await svc.prefetchNextUnit('u1');
      expect(jobs.create).not.toHaveBeenCalled();
    }
  });

  it('đã có job đang chạy cho chương sau: không tạo thêm', async () => {
    const { svc, jobs } = setup(next('PENDING'), true);
    await svc.prefetchNextUnit('u1');
    expect(jobs.create).not.toHaveBeenCalled();
  });

  it('hai lượt mở bài cùng lúc đụng unique: bỏ qua, không xếp hàng', async () => {
    const { svc, jobs, queue } = setup(next('PENDING'));
    jobs.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002' }));
    await svc.prefetchNextUnit('u1');
    expect(queue.lessonGenerate.add).not.toHaveBeenCalled();
  });
});
