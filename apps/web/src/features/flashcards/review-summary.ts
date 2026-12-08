import type { ReviewGrade } from '@learn/contracts';

export interface ReviewSummary {
  total: number;
  /** Khó/Tốt/Dễ: vẫn nhớ. */
  good: number;
  /** Quên. */
  again: number;
  nextLabel: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Màn ôn xong (spec 2026-12-08 mục 6): số đã nhớ / quên và khi nào ôn tiếp. */
export function summarize(
  grades: readonly ReviewGrade[],
  nextDueAt: string | null,
  now: Date,
): ReviewSummary {
  const again = grades.filter((g) => g === 'AGAIN').length;
  return { total: grades.length, good: grades.length - again, again, nextLabel: nextLabel(nextDueAt, now) };
}

function nextLabel(nextDueAt: string | null, now: Date): string {
  if (!nextDueAt) return 'Chưa có lịch ôn tới';
  const next = new Date(nextDueAt);
  const days = Math.round((dayStart(next) - dayStart(now)) / 86_400_000);
  if (days <= 0) return `Lần ôn tới: hôm nay, ${pad(next.getHours())}:${pad(next.getMinutes())}`;
  if (days === 1) return 'Lần ôn tới: ngày mai';
  return `Lần ôn tới: ${pad(next.getDate())}/${pad(next.getMonth() + 1)}`;
}
