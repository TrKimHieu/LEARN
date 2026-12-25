import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProgressService } from '../progress.service';

afterEach(() => vi.useRealTimers());

function setup(
  days: string[],
  state: unknown,
  upsertError?: unknown,
  subs: { createdAt: Date; durationMs: number }[] = [],
  reviews: { reviewedAt: Date }[] = [],
) {
  const upsert = vi.fn(async (_a?: unknown) => {
    if (upsertError) throw upsertError;
    return {};
  });
  const svc = new ProgressService(
    { countReadable: async () => 0 } as never,
    { countForOwner: async () => 0 } as never,
    { countCompleted: async () => 0 } as never,
    {
      averageForUser: async () => ({ _avg: { score: null } }),
      distinctStudyDays: async () => days.map((d) => ({ day: new Date(`${d}T00:00:00Z`) })),
    } as never,
    { summary: async () => ({}) } as never,
    {
      client: {
        streakState: { findUnique: async () => state, upsert },
        submission: { findMany: async () => subs },
        cardReview: { findMany: async () => reviews },
        flashcardReview: { findMany: async () => reviews },
        readingSession: { findMany: async () => [] },
      },
    } as never,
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
  it('hai lượt đọc đầu tiên đua nhau tạo dòng (P2002): không lỗi 500', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    const week = ['04', '05', '06', '07', '08', '09', '10'].map((d) => `2026-12-${d}`);
    const { svc, upsert } = setup(week, null, Object.assign(new Error('dup'), { code: 'P2002' }));
    await expect(svc.overview('u')).resolves.toMatchObject({ activeStreak: 7, streakFreezes: 1 });
    expect(upsert).toHaveBeenCalled();
  });
});

describe('ProgressService.overview — minutesToday', () => {
  it('chỉ cộng lượt nộp trong hôm nay theo giờ VN', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z')); // 12:00 giờ VN ngày 10
    const { svc } = setup([], null, undefined, [
      { createdAt: new Date('2026-12-10T01:00:00Z'), durationMs: 4 * 60_000 }, // 08:00 ngày 10
      { createdAt: new Date('2026-12-10T03:00:00Z'), durationMs: 90_000 },
      { createdAt: new Date('2026-12-09T16:30:00Z'), durationMs: 10 * 60_000 }, // 23:30 ngày 9
    ]);
    expect((await svc.overview('u')).minutesToday).toBe(6); // 5,5 phút làm tròn lên
  });
  it('phiên ngắn dưới 1 phút vẫn hiện 1 phút', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    const { svc } = setup([], null, undefined, [
      { createdAt: new Date('2026-12-10T04:00:00Z'), durationMs: 40_000 },
    ]);
    expect((await svc.overview('u')).minutesToday).toBe(1);
  });
  it('tính cả lượt ôn thẻ hôm nay (8 giây mỗi lượt), bỏ lượt hôm qua', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    const today = Array.from({ length: 10 }, () => ({
      reviewedAt: new Date('2026-12-10T02:00:00Z'),
    }));
    const { svc } = setup(
      [],
      null,
      undefined,
      [],
      [...today, { reviewedAt: new Date('2026-12-09T16:30:00Z') }],
    );
    // 2 bảng × 10 lượt × 8 giây = 160 giây → 3 phút
    expect((await svc.overview('u')).minutesToday).toBe(3);
  });
});

describe('ProgressService.calendar', () => {
  it('trả ngày đã học và ngày nghỉ được lấp, kể cả ngày vừa lấp lúc này', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    const { svc } = setup(['2026-12-10', '2026-12-08'], {
      freezesAvailable: 1,
      freezeUsedDays: ['2026-11-20'],
      lastAwardDay: null,
    });
    expect(await svc.calendar('u')).toEqual({
      today: '2026-12-10',
      studied: ['2026-12-10', '2026-12-08'],
      frozen: ['2026-11-20', '2026-12-09'],
    });
  });
  it('chưa học ngày nào: danh sách trống', async () => {
    const { svc } = setup([], null);
    expect(await svc.calendar('u')).toMatchObject({ studied: [], frozen: [] });
  });
});
