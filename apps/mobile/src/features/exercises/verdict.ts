import { tr } from '@/i18n';
/** Kết quả chấm một câu — phần chung của `CheckResult` và `PracticeMistakeResult`. */
export interface Verdict {
  isCorrect: boolean;
  correctAnswer?: unknown;
}

/** Dấu trên một ô đáp án sau khi chấm. */
export type Mark = 'ok' | 'bad';

/** `chosen`: người học đã chọn ô này; `right`: ô này thuộc đáp án đúng (chỉ biết khi trả lời sai). */
export function markOf(
  verdict: Verdict | undefined,
  chosen: boolean,
  right: boolean,
): Mark | undefined {
  if (!verdict) return undefined;
  if (verdict.isCorrect) return chosen ? 'ok' : undefined;
  if (right) return 'ok';
  return chosen ? 'bad' : undefined;
}

/** Mốc chuỗi đúng được ăn mừng lớn hơn: 3, rồi mỗi 5 câu. */
export function isMilestone(streak: number): boolean {
  return streak === 3 || (streak > 0 && streak % 5 === 0);
}

const PRAISE = [tr('Chính xác!'), tr('Chuẩn rồi!'), tr('Tuyệt vời!'), tr('Giỏi quá!')] as const;

/** `turn`: đây là lượt chấm thứ mấy, để lời khen không lặp lại hai câu liền. */
export function praise(turn: number, streak: number): string {
  return isMilestone(streak)
    ? tr('{0} câu đúng liên tiếp!', streak)
    : PRAISE[turn % PRAISE.length]!;
}
