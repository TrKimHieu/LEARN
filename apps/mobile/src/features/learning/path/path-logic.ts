import type { CoursePath } from '@learn/contracts';

/**
 * Khoá đang học (spec G6): khoá trong prefs nếu còn đọc được, không thì khoá sửa gần nhất.
 * `null` khi chưa có khoá nào.
 */
export function pickActiveCourse(
  prefsCourseId: string | null,
  courses: readonly { id: string; updatedAt: string }[],
): string | null {
  if (prefsCourseId && courses.some((c) => c.id === prefsCourseId)) return prefsCourseId;
  const latest = [...courses].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return latest?.id ?? null;
}

/** Bài đầu chưa hoàn thành (chương rồi bài); xong hết thì bài có strength thấp nhất. */
export function nextLessonId(path: CoursePath): string | null {
  const lessons = path.units.flatMap((u) => u.lessons);
  const open = lessons.find((l) => l.progressStatus !== 'COMPLETED');
  if (open) return open.id;
  const weakest = [...lessons].sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0))[0];
  return weakest?.id ?? null;
}

/** Hệ số lệch ngang của bài thứ `i` trên lộ trình zig-zag. */
export function zigzag(i: number): number {
  return [0, -1, 0, 1][i % 4]!;
}

/** Còn chương đang sinh bài: màn Học hỏi lại định kỳ. */
export function anyGenerating(path: CoursePath): boolean {
  return path.units.some((u) => u.status === 'GENERATING');
}

/** Mascot cạnh bài kế tiếp: ngủ để nhắc giữ chuỗi khi có chuỗi mà hôm nay chưa học. */
export function pathMascot(
  overview: { activeStreak: number; lastStudyDay: string | null } | undefined,
  today: string,
): 'idle' | 'sleeping' {
  if (!overview || overview.activeStreak <= 0) return 'idle';
  return overview.lastStudyDay !== null && overview.lastStudyDay >= today ? 'idle' : 'sleeping';
}

export type BannerUnit = {
  unitIndex: number;
  title: string;
  lessonIndex: number;
  lessonCount: number;
  guidebookMd: string | null;
};

/** Banner đầu màn Học: chương chứa bài kế tiếp (không có thì chương đầu). Số đếm từ 1. */
export function bannerUnit(path: CoursePath): BannerUnit | null {
  const next = nextLessonId(path);
  const k = Math.max(
    0,
    path.units.findIndex((u) => u.lessons.some((l) => l.id === next)),
  );
  const u = path.units[k];
  if (!u) return null;
  return {
    unitIndex: k + 1,
    title: u.title,
    lessonIndex: Math.max(1, u.lessons.findIndex((l) => l.id === next) + 1),
    lessonCount: u.lessons.length,
    guidebookMd: u.guidebookMd ?? null,
  };
}
