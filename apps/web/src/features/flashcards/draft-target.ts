/** Tên mặc định của bộ thẻ mới khi nhận thẻ nháp: tên khoá nguồn, để bộ thẻ không trôi khỏi khoá. */
export function defaultDeckTitle(courseTitle: string | null): string {
  return courseTitle ?? 'Bộ thẻ mới';
}

/** `/decks`: "Theo khóa học" và "Bộ thẻ riêng" (spec 2026-12-08 mục 5). */
export function groupDecks<T extends { courseId: string | null }>(decks: readonly T[]): { byCourse: T[]; personal: T[] } {
  return {
    byCourse: decks.filter((d) => d.courseId !== null),
    personal: decks.filter((d) => d.courseId === null),
  };
}
