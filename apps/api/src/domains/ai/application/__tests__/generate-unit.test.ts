import { describe, expect, it, vi } from 'vitest';
import { AiService } from '../ai.service';

function setup(
  unit: { status: string; updatedAt?: Date; aiJobs?: unknown[] } | null,
  hasActive = false,
) {
  const job = {
    id: 'j1',
    courseId: 'c1',
    documentId: null,
    type: 'GENERATE_UNIT',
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
  const credits = {
    charge: vi.fn(async (_u: string, _m: string, work: (tx: unknown) => unknown) => work({})),
  };
  const queue = { lessonGenerate: { add: vi.fn(async (..._args: unknown[]) => ({})) } };
  const jobs = {
    findWritableUnit: vi.fn(async () =>
      unit
        ? { id: 'u1', courseId: 'c1', updatedAt: new Date(), ...unit, course: { language: 'vi' } }
        : null,
    ),
    findActiveUnitJob: vi.fn(async () => (hasActive ? { ...job, id: 'old' } : null)),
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
  return { svc, credits, queue, jobs, job };
}

describe('AiService.generateUnit', () => {
  it('chương PENDING: trừ credit UNIT, tạo job GENERATE_UNIT, xếp hàng một lần', async () => {
    const { svc, credits, queue, jobs } = setup({ status: 'PENDING' });
    const res = await svc.generateUnit('me', 'u1');
    expect(res.id).toBe('j1');
    expect(credits.charge).toHaveBeenCalledWith('me', 'UNIT', expect.any(Function));
    expect(jobs.create.mock.calls[0]![0]).toMatchObject({ type: 'GENERATE_UNIT', unitId: 'u1' });
    expect(queue.lessonGenerate.add).toHaveBeenCalledTimes(1);
    expect(queue.lessonGenerate.add.mock.calls[0]![1]).toMatchObject({
      aiJobId: 'j1',
      unitId: 'u1',
    });
  });

  it('chương FAILED sinh lại được', async () => {
    const { svc, credits } = setup({ status: 'FAILED' });
    await svc.generateUnit('me', 'u1');
    expect(credits.charge).toHaveBeenCalledTimes(1);
  });

  it('đang có job cho chương: trả job đó, không trừ credit, không xếp hàng', async () => {
    const { svc, credits, queue } = setup({ status: 'PENDING' }, true);
    const res = await svc.generateUnit('me', 'u1');
    expect(res.id).toBe('old');
    expect(credits.charge).not.toHaveBeenCalled();
    expect(queue.lessonGenerate.add).not.toHaveBeenCalled();
  });

  it('chương READY hoặc GENERATING: 409, không trừ credit', async () => {
    for (const status of ['READY', 'GENERATING']) {
      const { svc, credits } = setup({ status });
      await expect(svc.generateUnit('me', 'u1')).rejects.toMatchObject({ status: 409 });
      expect(credits.charge).not.toHaveBeenCalled();
    }
  });

  it('chương READY còn bài tạo hỏng: tạo lại đúng các bài đó, không trừ credit', async () => {
    const { svc, credits, queue, jobs } = setup({
      status: 'READY',
      aiJobs: [
        {
          id: 'j0',
          status: 'SUCCEEDED',
          inputParams: {},
          error: {
            code: 'PARTIAL_FAILURES',
            detail: { partialFailures: [{ node: 'Grid', errors: ['x'] }] },
          },
        },
      ],
    });
    await svc.generateUnit('me', 'u1');
    expect(credits.charge).not.toHaveBeenCalled();
    expect(jobs.create.mock.calls[0]![0]).toMatchObject({
      type: 'GENERATE_UNIT',
      unitId: 'u1',
      idempotencyKey: 'unit:u1:retry:j0',
      params: { retryNodes: ['Grid'] },
    });
    expect(queue.lessonGenerate.add.mock.calls[0]![1]).toMatchObject({
      params: { retryNodes: ['Grid'] },
    });
  });

  it('không phải chủ khoá (hoặc không tồn tại): 404', async () => {
    const { svc, credits } = setup(null);
    await expect(svc.generateUnit('me', 'u1')).rejects.toMatchObject({ status: 404 });
    expect(credits.charge).not.toHaveBeenCalled();
  });

  it('hai POST đồng thời: lượt sau đụng idempotencyKey (P2002) thì trả job đang chạy, không xếp hàng', async () => {
    const { svc, credits, queue, jobs } = setup({ status: 'PENDING' });
    credits.charge.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'P2002' }));
    jobs.findActiveUnitJob
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...(await jobs.create()), id: 'other' });
    const res = await svc.generateUnit('me', 'u1');
    expect(res.id).toBe('other');
    expect(queue.lessonGenerate.add).not.toHaveBeenCalled();
  });

  it('idempotencyKey cố định theo lần cập nhật chương (không theo Date.now)', async () => {
    const updatedAt = new Date('2026-12-16T00:00:00Z');
    const { svc, jobs } = setup({ status: 'PENDING', updatedAt });
    await svc.generateUnit('me', 'u1');
    expect(jobs.create.mock.calls[0]![0]).toMatchObject({
      idempotencyKey: `unit:u1:${updatedAt.getTime()}`,
    });
  });

  it('GENERATING quá 2 lần hạn chót (worker chết) thì sinh lại được', async () => {
    const { svc, credits } = setup({
      status: 'GENERATING',
      updatedAt: new Date(Date.now() - 3 * 900_000),
    });
    await svc.generateUnit('me', 'u1');
    expect(credits.charge).toHaveBeenCalledTimes(1);
  });
});
