/**
 * Ghi nhớ (spec §4 3.1, 3.2) — hàm thuần. ⚙ Các ngưỡng dưới đây chỉnh lại sau khi đo thực tế.
 */
const DAY_MS = 86_400_000;

export const INITIAL_HALF_LIFE_DAYS = 2;
export const MAX_HALF_LIFE_DAYS = 60;
export const MIN_HALF_LIFE_DAYS = 1;
/** Từ ngưỡng này trở lên bài "vàng"; dưới `CRACKED_STRENGTH` là "nứt". */
export const MASTERED_STRENGTH = 0.8;
export const CRACKED_STRENGTH = 0.5;
/** Đúng liên tiếp chừng này lần (ở các phiên khác nhau) thì khép câu sai. */
export const RESOLVE_STREAK = 2;

/** strength = exp(-Δt / halfLife), Δt tính bằng ngày, chặn trong [0, 1]. */
export function strengthAt(halfLifeDays: number, lastPracticedAt: Date, now: Date): number {
  const days = Math.max(0, now.getTime() - lastPracticedAt.getTime()) / DAY_MS;
  return Math.exp(-days / halfLifeDays);
}

/** Làm bài ≥80% thì halfLife ×2 (≤60 ngày); <50% thì ÷2 (≥1 ngày); còn lại giữ nguyên. */
export function nextHalfLife(halfLifeDays: number, percent: number): number {
  if (percent >= 80) return Math.min(MAX_HALF_LIFE_DAYS, halfLifeDays * 2);
  if (percent < 50) return Math.max(MIN_HALF_LIFE_DAYS, halfLifeDays / 2);
  return halfLifeDays;
}

export interface MistakeState {
  wrongCount: number;
  correctStreak: number;
  lastWrongAt: Date;
  resolvedAt: Date | null;
}

/**
 * Trạng thái lỗi sai sau một lượt trả lời. `null` = không có gì để ghi (đúng mà chưa từng sai).
 * Sai thì mở (lại) câu và xoá chuỗi đúng; đúng thì cộng chuỗi, đủ `RESOLVE_STREAK` thì khép.
 */
export function nextMistake(
  current: MistakeState | null,
  isCorrect: boolean,
  now: Date,
): MistakeState | null {
  if (!isCorrect) {
    return {
      wrongCount: (current?.wrongCount ?? 0) + 1,
      correctStreak: 0,
      lastWrongAt: now,
      resolvedAt: null,
    };
  }
  if (!current) return null;
  if (current.resolvedAt) return current;
  const correctStreak = current.correctStreak + 1;
  return { ...current, correctStreak, resolvedAt: correctStreak >= RESOLVE_STREAK ? now : null };
}

/** Chương thành thạo khi có bài và mọi bài đều ≥ MASTERED_STRENGTH (bài chưa luyện = null). */
export function unitMastered(strengths: Array<number | null>): boolean {
  return strengths.length > 0 && strengths.every((s) => s !== null && s >= MASTERED_STRENGTH);
}
