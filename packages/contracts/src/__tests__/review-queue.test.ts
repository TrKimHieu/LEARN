import { describe, expect, it } from 'vitest';
import { reviewQueueItemSchema } from '../review';
import { sm2 } from '../sm2';

const flashcard = {
  kind: 'flashcard',
  id: 'f1',
  deckId: 'd1',
  deckTitle: 'Bộ',
  front: 'Hỏi',
  back: 'Đáp',
  dueAt: '2026-12-08T00:00:00.000Z',
};

describe('review queue item', () => {
  it('máy chủ cũ không trả trạng thái SM-2 vẫn hợp lệ', () => {
    expect(reviewQueueItemSchema.safeParse(flashcard).success).toBe(true);
  });

  it('giữ trạng thái SM-2 khi có', () => {
    const sm = { easeFactor: 2.5, intervalDays: 6, repetitions: 2, lapses: 1 };
    expect(reviewQueueItemSchema.parse({ ...flashcard, ...sm })).toMatchObject(sm);
  });
});

describe('sm2 từ contracts', () => {
  it('GOOD ở lần lặp 2 cho 15 ngày', () => {
    expect(
      sm2({ easeFactor: 2.5, intervalDays: 6, repetitions: 2, lapses: 0 }, 'GOOD').intervalDays,
    ).toBe(15);
  });
});
