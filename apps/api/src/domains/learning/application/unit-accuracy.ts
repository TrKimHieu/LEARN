export interface LessonAccuracy {
  unitId: string;
  unitTitle: string;
  courseId: string;
  lessonId: string;
  correct: number;
  total: number;
}

/** Gộp tỉ lệ đúng từng bài thành từng chương, kèm bài yếu nhất để người học luyện ngay. */
export function mergeUnits(rows: readonly LessonAccuracy[]) {
  const byUnit = new Map<string, LessonAccuracy[]>();
  for (const r of rows) byUnit.set(r.unitId, [...(byUnit.get(r.unitId) ?? []), r]);
  return [...byUnit.values()].map((lessons) => {
    const { unitId, unitTitle, courseId } = lessons[0]!;
    const weakest = lessons.reduce((a, b) => (b.correct / b.total < a.correct / a.total ? b : a));
    return {
      unitId,
      unitTitle,
      courseId,
      correct: lessons.reduce((n, l) => n + l.correct, 0),
      total: lessons.reduce((n, l) => n + l.total, 0),
      practiceLessonId: weakest.lessonId,
    };
  });
}
