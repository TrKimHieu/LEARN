import { describe, expect, it, vi } from 'vitest';
import { recordAnswers, recordMastery } from '../memory-store';

const now = new Date('2026-12-02T00:00:00Z');

function fakeTx(existing: unknown[] = [], mastery: unknown = null) {
  return {
    mistakeItem: {
      findMany: vi.fn(async (_a?: unknown) => existing),
      upsert: vi.fn(async (_a?: unknown) => ({})),
    },
    lessonMastery: {
      findUnique: vi.fn(async (_a?: unknown) => mastery),
      upsert: vi.fn(async (_a?: unknown) => ({})),
    },
  };
}

describe('recordAnswers', () => {
  it('sai thì tạo lỗi sai; đúng mà chưa từng sai thì không ghi', async () => {
    const tx = fakeTx();
    await recordAnswers(
      tx as never,
      'u',
      [
        { questionId: 'q1', isCorrect: false },
        { questionId: 'q2', isCorrect: true },
      ],
      now,
    );
    expect(tx.mistakeItem.upsert).toHaveBeenCalledTimes(1);
    expect(tx.mistakeItem.upsert.mock.calls[0]![0]).toMatchObject({
      where: { userId_questionId: { userId: 'u', questionId: 'q1' } },
      create: { wrongCount: 1, correctStreak: 0, resolvedAt: null },
    });
  });
  it('câu đã khép mà đúng tiếp thì không ghi', async () => {
    const tx = fakeTx([
      { questionId: 'q1', wrongCount: 1, correctStreak: 2, lastWrongAt: now, resolvedAt: now },
    ]);
    await recordAnswers(tx as never, 'u', [{ questionId: 'q1', isCorrect: true }], now);
    expect(tx.mistakeItem.upsert).not.toHaveBeenCalled();
  });
});

describe('recordMastery', () => {
  it('lần đầu halfLife 2 → 4 khi đạt 100%; lần sau dựa trên halfLife cũ', async () => {
    const tx = fakeTx();
    await recordMastery(tx as never, 'u', 'l', 100, now);
    expect(tx.lessonMastery.upsert.mock.calls[0]![0]).toMatchObject({
      create: { halfLifeDays: 4, lastPracticedAt: now },
    });
    const tx2 = fakeTx([], { halfLifeDays: 8 });
    await recordMastery(tx2 as never, 'u', 'l', 20, now);
    expect(tx2.lessonMastery.upsert.mock.calls[0]![0]).toMatchObject({
      update: { halfLifeDays: 4 },
    });
  });
});
