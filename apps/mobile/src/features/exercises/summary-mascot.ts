/** Mascot ở màn tổng kết bài (spec G6 "Mascot"): `celebrate` khi bài này làm cả chương thành thạo. */
export function summaryMascot(
  passed: boolean,
  unitMastered: boolean,
): 'celebrate' | 'proud' | 'confused' {
  if (!passed) return 'confused';
  return unitMastered ? 'celebrate' : 'proud';
}

/** Chương chứa bài `lessonId` đã `mastered` chưa, theo lộ trình mới nhất. */
export function unitMasteredFor(
  path: { units: readonly { mastered: boolean; lessons: readonly { id: string }[] }[] } | undefined,
  lessonId: string,
): boolean {
  return path?.units.find((u) => u.lessons.some((l) => l.id === lessonId))?.mastered ?? false;
}
