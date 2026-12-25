import type { CoursePath } from '@learn/contracts';
import { serverText } from '@/i18n/server-text';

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

/** Đã học hết khoá: chương nào cũng có bài và bài nào cũng hoàn thành. */
export function courseFinished(path: CoursePath): boolean {
  return (
    path.units.length > 0 &&
    path.units.every(
      (u) => u.lessons.length > 0 && u.lessons.every((l) => l.progressStatus === 'COMPLETED'),
    )
  );
}

/** Hệ số lệch ngang của bài thứ `i`: theo hình sin, 8 bài một chu kỳ, để lộ trình uốn cong đều. */
export function pathCurve(i: number): number {
  return Math.round(-Math.sin((i * Math.PI) / 4) * 100) / 100 || 0; // `|| 0`: bỏ -0
}

/** Chương đang ở mép trên khung cuộn: chương cuối cùng bắt đầu trước `y`. */
export function unitAt(tops: readonly (number | undefined)[], y: number): number {
  // Không dùng findLastIndex: chưa chắc Hermes trên máy cũ có.
  for (let k = tops.length - 1; k > 0; k--) {
    const top = tops[k];
    if (top !== undefined && top <= y) return k;
  }
  return 0;
}

/** Còn chương đang sinh bài: màn Học hỏi lại định kỳ. */
export function anyGenerating(path: CoursePath): boolean {
  return path.units.some((u) => u.status === 'GENERATING' || !!u.generation?.retrying);
}

/**
 * Mascot cạnh bài kế tiếp đổi cảm xúc theo việc học: chưa học bao giờ thì chờ, mất chuỗi thì chán,
 * có chuỗi mà hôm nay chưa học thì ngủ gật (nhắc giữ chuỗi), học rồi thì vui, chuỗi từ 7 ngày thì tự hào.
 */
export function pathMascot(
  overview: { activeStreak: number; lastStudyDay: string | null } | undefined,
  today: string,
): 'idle' | 'sleeping' | 'bored' | 'happy' | 'proud' {
  if (!overview || overview.lastStudyDay === null) return 'idle';
  const studiedToday = overview.lastStudyDay >= today;
  if (overview.activeStreak <= 0) return 'bored';
  if (!studiedToday) return 'sleeping';
  return overview.activeStreak >= 7 ? 'proud' : 'happy';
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
    title: serverText(u.title) ?? u.title,
    lessonIndex: Math.max(1, u.lessons.findIndex((l) => l.id === next) + 1),
    lessonCount: u.lessons.length,
    guidebookMd: u.guidebookMd ?? null,
  };
}
