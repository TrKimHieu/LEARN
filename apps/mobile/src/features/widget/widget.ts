import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect } from 'react';
import type { CoursePath } from '@/contracts';
import { language } from '@/i18n';
import { nextLessonId } from '@/features/learning/path/path-logic';

/** Module Android ở `modules/learn-widget`; iOS và Expo Go không có nên là null. */
const native = requireOptionalNativeModule<{
  setData: (json: string | null) => void;
  canPin: () => boolean;
  pin: () => boolean;
}>('LearnWidget');

/** Ghi dữ liệu cho widget màn hình chính. Chưa tải đủ thì giữ bản cũ. */
export function useWidgetSync(
  overview: { activeStreak: number; lastStudyDay: string | null } | undefined,
  due: number,
  path: CoursePath | undefined,
): void {
  const id = path && nextLessonId(path);
  const lesson = path?.units.flatMap((u) => u.lessons).find((l) => l.id === id);
  const json =
    overview &&
    JSON.stringify({
      lang: language,
      streak: overview.activeStreak,
      lastStudyDay: overview.lastStudyDay ?? '',
      due,
      lessonTitle: lesson?.title ?? '',
      lessonLink: lesson ? `learn://course/${path!.courseId}/lesson/${lesson.id}` : '',
    });
  useEffect(() => {
    if (json) native?.setData(json);
  }, [json]);
}

/** Đăng xuất: widget không giữ số liệu của tài khoản vừa thoát. */
export const clearWidget = () => native?.setData(null);
export const canPinWidget = () => native?.canPin() ?? false;
export const pinWidget = () => native?.pin();
