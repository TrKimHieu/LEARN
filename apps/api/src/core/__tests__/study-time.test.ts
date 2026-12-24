import { describe, expect, it, vi } from 'vitest';
import { studyByDay } from '../study-time';

const VN = 'Asia/Ho_Chi_Minh';
const many = (rows: unknown[]) => ({ findMany: vi.fn().mockResolvedValue(rows) });

describe('studyByDay', () => {
  it('cộng thời gian đọc bài với làm bài và ôn thẻ, theo ngày địa phương', async () => {
    const db = {
      submission: many([{ createdAt: new Date('2026-12-24T03:00:00Z'), durationMs: 60_000 }]),
      cardReview: many([]),
      flashcardReview: many([]),
      readingSession: many([
        { readAt: new Date('2026-12-24T04:00:00Z'), durationMs: 20 * 60_000 },
        // 17:30 UTC ngày 24 đã là ngày 25 ở Việt Nam.
        { readAt: new Date('2026-12-24T17:30:00Z'), durationMs: 5 * 60_000 },
      ]),
    };
    const days = await studyByDay(db as never, 'u1', new Date('2026-12-20T00:00:00Z'), VN);
    expect(days.get('2026-12-24')).toEqual({ minutes: 21, reviews: 0 });
    expect(days.get('2026-12-25')).toEqual({ minutes: 5, reviews: 0 });
  });
});
