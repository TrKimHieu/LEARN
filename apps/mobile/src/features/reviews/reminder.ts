import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { cancelScheduled, ensureNotificationPermission, scheduleAt } from '@/lib/notifications';
import { useAuth } from '@/features/auth/auth-context';
import { NOTIFY_ID, hasServerReviewPush } from './server-push';

export { setServerReviewPush } from './server-push';

const KEY = 'learn.reminder.review';
/** Khi chưa đọc được lựa chọn của tài khoản; khớp mặc định của máy chủ. */
export const REMINDER_HOUR = 19;

/** Lần nhắc kế tiếp: hôm nay lúc `hour` giờ nếu còn kịp, không thì ngày mai (giờ máy, chỉ để báo). */
export function nextReminderAt(now: Date, hour = REMINDER_HOUR): Date {
  const at = new Date(now);
  at.setHours(hour, 0, 0, 0);
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
  return at;
}

/**
 * Công tắc nhắc ôn, mặc định bật như máy chủ (`User.reviewReminder`): chưa chọn trên máy thì theo tài khoản.
 * Bật thì xin quyền; từ chối thì giữ tắt.
 * Báo lên máy chủ (`reviewReminder`) để bật/tắt push nhắc ôn; lỗi mạng thì vẫn giữ lựa chọn trên máy.
 */
export function useReviewReminder() {
  const account = useAuth().user?.reviewReminder ?? true;
  const [stored, setStored] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setStored(v === null ? null : v === '1'))
      .catch(() => undefined);
  }, []);
  const enabled = stored ?? account;
  const setEnabled = setStored;
  const set = useCallback(async (on: boolean) => {
    const ok = on ? await ensureNotificationPermission() : true;
    const next = on && ok;
    setEnabled(next);
    await AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => undefined);
    if (!next) await cancelScheduled(NOTIFY_ID);
    await apiFetch('/api/v1/auth/me', { method: 'PATCH', body: { reviewReminder: next } }).catch(
      () => undefined,
    );
    return next;
  }, []);
  return { enabled, set };
}

/**
 * Nội dung nhắc học (T4-4). `remaining` là các việc hôm nay chưa xong (rỗng = đạt mục tiêu, không nhắc).
 * Qua giờ nhắc thì lần nhắc kế tiếp là ngày mai, khi chưa biết việc của ngày mai: dùng câu chung.
 */
export function studyReminderText(
  remaining: string[],
  now: Date,
  at: Date,
  /** T4-5: số ngày của chuỗi đang có nhưng hôm nay chưa có ngày học (chưa nộp bài, chưa ôn thẻ); 0 = không nguy cơ. */
  streakAtRisk = 0,
): { title: string; body: string } | null {
  if (at.getDate() !== now.getDate()) {
    return remaining.length > 0 || streakAtRisk > 0
      ? { title: 'Đến giờ học', body: 'Mở LEARN để xem việc hôm nay.' }
      : null;
  }
  // Không trách móc (phản mục tiêu của spec): chỉ nói chuỗi còn giữ được.
  if (streakAtRisk > 0) {
    return {
      title: `Giữ chuỗi ${streakAtRisk} ngày`,
      body:
        remaining.length > 0
          ? remaining.join(' · ')
          : 'Ôn vài thẻ hoặc làm một bài luyện tập để giữ chuỗi.',
    };
  }
  if (remaining.length === 0) return null;
  return { title: `Còn ${remaining.length} việc hôm nay`, body: remaining.join(' · ') };
}

/** Gọi khi màn Học biết danh sách việc hôm nay: còn việc (hoặc chuỗi sắp đứt) thì hẹn nhắc lúc `hour` giờ, không thì huỷ. */
export async function syncStudyReminder(
  remaining: string[],
  now = new Date(),
  streakAtRisk = 0,
  hour = REMINDER_HOUR,
): Promise<void> {
  const on = !hasServerReviewPush() && (await AsyncStorage.getItem(KEY).catch(() => null)) !== '0'; // mặc định bật
  const at = nextReminderAt(now, hour);
  const text = on ? studyReminderText(remaining, now, at, streakAtRisk) : null;
  if (!text) return cancelScheduled(NOTIFY_ID);
  return scheduleAt(NOTIFY_ID, at, text.title, text.body);
}
