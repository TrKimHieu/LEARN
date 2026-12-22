import { createHash } from 'node:crypto';
import type { ChestReward } from '@learn/contracts';

export const MAX_HEARTS = 5;
export const HEART_MS = 30 * 60_000;
export const BOOST_MS = 10 * 60_000;
export const QUEST_XP = 5;
export const COURSE_MASTERED_XP = 50;

export interface HeartRow {
  hearts: number;
  heartsAt: Date;
  boostUntil: Date | null;
}

/** Tim lúc `now`: hồi 1 tim mỗi 30 phút kể từ `heartsAt`. Chưa có dòng = đầy tim. */
export function heartsAt(
  row: HeartRow | null,
  now: Date,
): { hearts: number; since: Date; nextHeartAt: Date | null } {
  if (!row || row.hearts >= MAX_HEARTS)
    return { hearts: MAX_HEARTS, since: now, nextHeartAt: null };
  const gained = Math.max(0, Math.floor((now.getTime() - row.heartsAt.getTime()) / HEART_MS));
  const hearts = Math.min(MAX_HEARTS, row.hearts + gained);
  if (hearts === MAX_HEARTS) return { hearts, since: now, nextHeartAt: null };
  const since = new Date(row.heartsAt.getTime() + gained * HEART_MS);
  return { hearts, since, nextHeartAt: new Date(since.getTime() + HEART_MS) };
}

/** Hết tim thì XP giảm nửa và mất nhân đôi; còn tim và đang có quà nhân thì gấp đôi. */
export function xpMultiplier(row: HeartRow | null, now: Date): number {
  if (heartsAt(row, now).hearts === 0) return 0.5;
  return row?.boostUntil && row.boostUntil > now ? 2 : 1;
}

const seed = (...parts: string[]): number =>
  createHash('sha256').update(parts.join('|')).digest().readUInt32BE(0);

/** Quà cố định theo (người dùng, chương) nên mở lại hay gửi lại không ra quà khác. */
export function chestReward(userId: string, unitId: string): ChestReward {
  const n = seed('chest', userId, unitId) % 10;
  if (n < 6) return { kind: 'XP', xp: 10 + (n % 3) * 5 };
  return n < 8 ? { kind: 'FREEZE', xp: 0 } : { kind: 'BOOST', xp: 0 };
}

export interface DayFacts {
  passed: number;
  correct: number;
  reviews: number;
  minutes: number;
  goalMinutes: number;
}

const POOL = [
  {
    code: 'PASS_1',
    title: () => 'Đạt 1 bài luyện tập',
    target: () => 1,
    of: (f: DayFacts) => f.passed,
  },
  {
    code: 'CORRECT_10',
    title: () => 'Làm đúng 10 câu',
    target: () => 10,
    of: (f: DayFacts) => f.correct,
  },
  { code: 'REVIEW_10', title: () => 'Ôn 10 thẻ', target: () => 10, of: (f: DayFacts) => f.reviews },
];
const GOAL = {
  code: 'GOAL',
  title: (f: DayFacts) => `Học đủ ${f.goalMinutes} phút`,
  target: (f: DayFacts) => f.goalMinutes,
  of: (f: DayFacts) => f.minutes,
};

/** 3 nhiệm vụ của ngày: luôn có mục tiêu phút, cộng 2 việc xoay vòng cố định theo (người dùng, ngày). */
export function questsFor(userId: string, day: string, facts: DayFacts) {
  const skip = seed('quest', userId, day) % POOL.length;
  return [GOAL, ...POOL.filter((_, i) => i !== skip)].map((q) => {
    const target = q.target(facts);
    return {
      code: q.code,
      title: q.title(facts),
      target,
      progress: Math.min(target, q.of(facts)),
      xp: QUEST_XP,
    };
  });
}
