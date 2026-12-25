import { useEffect } from 'react';
import { syncStudyReminder } from '@/features/reviews/reminder';
import { isDone, type TodayTask } from './today-plan';
import type { useTodayPlan } from './use-today-plan';
import { tr } from '@/i18n';

/** Một dòng trong thông báo nhắc học. */
function reminderLabel(task: TodayTask): string {
  switch (task.kind) {
    case 'review':
      return tr('{0} câu hỏi đến hạn', task.dueCount);
    case 'lesson':
      return tr('Bài: {0}', task.title);
    case 'exercise':
      return tr('Luyện lại: {0}', task.lessonTitle);
  }
}

/** Đồng bộ thông báo nhắc học theo việc hôm nay (T4-4, T4-5). Dùng ở màn Học cũ và mới. */
/** `hour`: giờ nhắc đã chọn; undefined khi chưa tải xong thì dùng giờ mặc định. */
export function useReminderSync(t: ReturnType<typeof useTodayPlan>, hour?: number) {
  // T4-4: nhắc học theo việc hôm nay còn dở; xong hết thì huỷ nhắc.
  const remaining = t.plan
    ? t.plan.tasks.filter((task) => !isDone(t.plan!, task, t.liveDue)).map(reminderLabel)
    : null;
  // Khoá chuỗi để effect chỉ chạy khi danh sách việc còn dở thật sự đổi.
  const remainingKey = remaining ? JSON.stringify(remaining) : null;
  // T4-5: có chuỗi mà hôm nay chưa có ngày học (ngày học theo server, xem T4-1) thì nhắc giữ chuỗi.
  const lastStudyDay = t.overview.data?.lastStudyDay ?? null;
  const activeStreak = t.overview.data?.activeStreak ?? 0;
  const streakAtRisk =
    activeStreak > 0 && (lastStudyDay === null || lastStudyDay < t.day) ? activeStreak : 0;
  useEffect(() => {
    if (remainingKey !== null)
      void syncStudyReminder(JSON.parse(remainingKey) as string[], new Date(), streakAtRisk, hour);
  }, [remainingKey, streakAtRisk, hour]);
}
