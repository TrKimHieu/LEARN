import type { Href } from 'expo-router';
import { useCourses } from '@/features/courses/courses-api';
import { routes } from '@/lib/routes';
import { useCoursePath, usePrefs } from './path-api';
import { courseFinished, nextLessonId, pickActiveCourse } from './path-logic';

/** Bài cần học tiếp của khoá đang học. `empty`: chưa có khoá nào. Chưa có bài thì về lộ trình. */
export function useNextUp() {
  const courses = useCourses();
  const list = courses.data?.courses ?? [];
  const courseId = pickActiveCourse(usePrefs().data?.activeCourseId ?? null, list);
  const path = useCoursePath(courseId).data;
  const lessonId = path ? nextLessonId(path) : null;
  const at = courseId && lessonId;
  return {
    ready: courses.data != null,
    empty: courses.data != null && list.length === 0,
    /** Hết bài mới: `lesson` là bài yếu nhất để ôn. */
    finished: path != null && courseFinished(path),
    lesson: at ? routes.lesson(courseId, lessonId) : ('/' as Href),
    practice: at ? routes.practice(courseId, lessonId) : ('/' as Href),
  };
}

export type NextUp = ReturnType<typeof useNextUp>;
