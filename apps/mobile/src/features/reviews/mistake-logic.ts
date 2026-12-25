import { tr } from '@/i18n';
/** Bài đang "nứt" (strength < 0,5) của lộ trình, yếu nhất trước — gợi ý ôn ở tab Ôn tập. */
export function crackedLessons<T extends { id: string; title: string; strength: number | null }>(
  path: { units: readonly { lessons: readonly T[] }[] } | undefined,
): T[] {
  // Ngưỡng khớp CRACKED_STRENGTH ở apps/api/src/core/srs/mastery.ts.
  return (path?.units.flatMap((u) => u.lessons) ?? [])
    .filter((l) => l.strength !== null && l.strength < 0.5)
    .sort((a, b) => a.strength! - b.strength!);
}

/** Một dòng tổng kết phiên luyện lỗi sai. */
export function mistakeSummary(done: readonly { resolved: boolean }[]): string {
  if (done.length === 0) return tr('Chưa luyện câu nào');
  return tr('Đã luyện {0} câu · xong {1} câu', done.length, done.filter((d) => d.resolved).length);
}
