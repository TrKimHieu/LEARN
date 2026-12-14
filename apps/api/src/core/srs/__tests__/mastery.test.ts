import { describe, expect, it } from 'vitest';
import { MASTERED_STRENGTH, nextHalfLife, nextMistake, strengthAt, unitMastered } from '../mastery';

const DAY = 86_400_000;
const t0 = new Date('2026-12-01T00:00:00Z');

describe('strengthAt', () => {
  it('exp(-Δt/halfLife): vừa luyện = 1, sau đúng halfLife ≈ 0,37', () => {
    expect(strengthAt(2, t0, t0)).toBe(1);
    expect(strengthAt(2, t0, new Date(t0.getTime() + 2 * DAY))).toBeCloseTo(Math.exp(-1));
  });
  it('đồng hồ lệch (lastPracticedAt ở tương lai) không vượt 1', () => {
    expect(strengthAt(2, new Date(t0.getTime() + DAY), t0)).toBe(1);
  });
});

describe('nextHalfLife', () => {
  it('≥80% nhân 2, tối đa 60', () => {
    expect(nextHalfLife(2, 80)).toBe(4);
    expect(nextHalfLife(40, 100)).toBe(60);
  });
  it('<50% chia 2, tối thiểu 1', () => {
    expect(nextHalfLife(4, 49)).toBe(2);
    expect(nextHalfLife(1.5, 0)).toBe(1);
  });
  it('50–79% giữ nguyên', () => {
    expect(nextHalfLife(4, 50)).toBe(4);
    expect(nextHalfLife(4, 79)).toBe(4);
  });
});

describe('nextMistake', () => {
  const now = new Date('2026-12-02T00:00:00Z');
  it('sai lần đầu: tạo mới', () => {
    expect(nextMistake(null, false, now)).toEqual({
      wrongCount: 1,
      correctStreak: 0,
      lastWrongAt: now,
      resolvedAt: null,
    });
  });
  it('đúng mà chưa từng sai: không tạo', () => {
    expect(nextMistake(null, true, now)).toBeNull();
  });
  it('đúng 2 lần liên tiếp thì khép, sai lại thì mở lại', () => {
    const m1 = nextMistake(
      { wrongCount: 1, correctStreak: 0, lastWrongAt: t0, resolvedAt: null },
      true,
      now,
    )!;
    expect(m1).toMatchObject({ correctStreak: 1, resolvedAt: null });
    const m2 = nextMistake(m1, true, now)!;
    expect(m2).toMatchObject({ correctStreak: 2, resolvedAt: now });
    const m3 = nextMistake(m2, false, now)!;
    expect(m3).toMatchObject({
      wrongCount: 2,
      correctStreak: 0,
      resolvedAt: null,
      lastWrongAt: now,
    });
  });
  it('câu đã khép mà đúng tiếp: giữ nguyên', () => {
    const closed = { wrongCount: 1, correctStreak: 2, lastWrongAt: t0, resolvedAt: t0 };
    expect(nextMistake(closed, true, now)).toEqual(closed);
  });
});

describe('unitMastered', () => {
  it('mọi bài ≥ 0,8 mới thành thạo; bài null hoặc chương rỗng thì không', () => {
    expect(unitMastered([MASTERED_STRENGTH, 0.95])).toBe(true);
    expect(unitMastered([0.9, 0.79])).toBe(false);
    expect(unitMastered([0.9, null])).toBe(false);
    expect(unitMastered([])).toBe(false);
  });
});
