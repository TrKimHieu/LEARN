import { describe, expect, it } from 'vitest';
import { summarize } from './review-summary';

const now = new Date(2026, 11, 8, 10, 0);

describe('summarize', () => {
  it('đếm nhớ tốt / cần ôn lại và lịch ngày mai', () => {
    expect(summarize(['GOOD', 'EASY', 'AGAIN'], new Date(2026, 11, 9, 8, 0).toISOString(), now)).toEqual({
      total: 3,
      good: 2,
      again: 1,
      nextLabel: 'Lần ôn tới: ngày mai',
    });
  });

  it('Khó tính là nhớ tốt (không phải quên)', () => {
    expect(summarize(['HARD'], null, now)).toMatchObject({ good: 1, again: 0 });
  });

  it('hạn kế tiếp trong hôm nay ghi giờ', () => {
    expect(summarize([], new Date(2026, 11, 8, 15, 30).toISOString(), now).nextLabel).toBe(
      'Lần ôn tới: hôm nay, 15:30',
    );
  });

  it('hạn xa hơn ghi ngày', () => {
    expect(summarize([], new Date(2026, 11, 14, 9, 0).toISOString(), now).nextLabel).toBe(
      'Lần ôn tới: 14/12',
    );
  });

  it('không có lịch', () => {
    expect(summarize([], null, now)).toEqual({ total: 0, good: 0, again: 0, nextLabel: 'Chưa có lịch ôn tới' });
  });
});
