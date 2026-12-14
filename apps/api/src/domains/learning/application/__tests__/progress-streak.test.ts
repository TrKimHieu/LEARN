import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProgressService } from '../progress.service';

afterEach(() => vi.useRealTimers());

function setup(days: string[], state: unknown) {
  const upsert = vi.fn(async (_a?: unknown) => ({}));
  const svc = new ProgressService(
    { countReadable: async () => 0 } as never,
    { countForOwner: async () => 0 } as never,
    { countCompleted: async () => 0 } as never,
    {
      averageForUser: async () => ({ _avg: { score: null } }),
      distinctStudyDays: async () => days.map((d) => ({ day: new Date(`${d}T00:00:00Z`) })),
    } as never,
    { summary: async () => ({}) } as never,
    { client: { streakState: { findUnique: async () => state, upsert } } } as never,
  );
  return { svc, upsert };
}

describe('ProgressService.overview — freeze', () => {
  it('lấp ngày lỡ bằng freeze và ghi lại', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z')); // 12:00 giờ VN
    const { svc, upsert } = setup(['2026-12-10', '2026-12-08'], {
      freezesAvailable: 1,
      freezeUsedDays: [],
      lastAwardDay: null,
    });
    const o = await svc.overview('u');
    expect(o).toMatchObject({ activeStreak: 3, streakFreezes: 0 });
    expect(upsert.mock.calls[0]![0]).toMatchObject({
      update: { freezesAvailable: 0, freezeUsedDays: ['2026-12-09'] },
    });
  });
  it('không đổi gì thì không ghi', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    const { svc, upsert } = setup(['2026-12-10'], null);
    expect(await svc.overview('u')).toMatchObject({ activeStreak: 1, streakFreezes: 0 });
    expect(upsert).not.toHaveBeenCalled();
  });
});
