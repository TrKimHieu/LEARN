import { describe, expect, it } from 'vitest';
import { chestReward, HEART_MS, heartsAt, questsFor, xpMultiplier } from '../game-rules';

const now = new Date('2026-12-24T10:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);
const row = (hearts: number, ms: number, boostUntil: Date | null = null) => ({
  hearts,
  heartsAt: ago(ms),
  boostUntil,
});

describe('tim', () => {
  it('chưa có dòng thì đầy; hồi 1 tim mỗi 30 phút, tối đa 5', () => {
    expect(heartsAt(null, now)).toMatchObject({ hearts: 5, nextHeartAt: null });
    expect(heartsAt(row(0, HEART_MS * 2 + 60_000), now)).toEqual({
      hearts: 2,
      since: ago(60_000),
      nextHeartAt: new Date(now.getTime() + HEART_MS - 60_000),
    });
    expect(heartsAt(row(1, HEART_MS * 100), now).hearts).toBe(5);
  });

  it('hết tim giảm nửa XP dù đang có nhân đôi', () => {
    const later = new Date(now.getTime() + 60_000);
    expect(xpMultiplier(null, now)).toBe(1);
    expect(xpMultiplier(row(3, 0, later), now)).toBe(2);
    expect(xpMultiplier(row(3, 0, ago(1)), now)).toBe(1);
    expect(xpMultiplier(row(0, 0, later), now)).toBe(0.5);
  });
});

it('quà rương cố định theo người dùng và chương, đủ cả ba loại', () => {
  expect(chestReward('u', 'c1')).toEqual(chestReward('u', 'c1'));
  const kinds = new Set(Array.from({ length: 100 }, (_, i) => chestReward('u', `c${i}`).kind));
  expect(kinds).toEqual(new Set(['XP', 'FREEZE', 'BOOST']));
});

it('mỗi ngày 3 nhiệm vụ, không đổi trong ngày, tiến độ không vượt mục tiêu', () => {
  const facts = { passed: 9, correct: 3, reviews: 0, minutes: 99, goalMinutes: 15 };
  const a = questsFor('u', '2026-12-24', facts);
  expect(a).toEqual(questsFor('u', '2026-12-24', facts));
  expect(a).toHaveLength(3);
  expect(a[0]).toMatchObject({ code: 'GOAL', target: 15, progress: 15 });
});
