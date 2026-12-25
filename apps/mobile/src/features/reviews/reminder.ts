import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { apiFetch } from '@/lib/api-client';
import {
  cancelScheduled,
  ensureNotificationPermission,
  hasNotificationPermission,
  scheduleAt,
} from '@/lib/notifications';
import { useAuth } from '@/features/auth/auth-context';
import { registerPushToken } from '@/features/notifications/push-registration';
import { cancelReminders, hasServerReviewPush, REMINDER_DAYS, reminderId } from './server-push';
import { tr } from '@/i18n';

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
  // Máy chưa cho phép thì không có nhắc nào tới, dù tài khoản đang bật. Xem lại khi từ Cài đặt về.
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const look = () => void hasNotificationPermission().then(setAllowed);
    look();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && look());
    return () => sub.remove();
  }, []);
  const enabled = allowed && (stored ?? account);
  const setEnabled = setStored;
  const set = useCallback(async (on: boolean) => {
    const ok = on ? await ensureNotificationPermission() : true;
    const next = on && ok;
    setEnabled(next);
    if (next) {
      setAllowed(true);
      void registerPushToken();
    }
    await AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => undefined);
    if (!next) await cancelReminders();
    // Lần đồng bộ lúc mở app chạy khi chưa có quyền nên chưa hẹn được gì.
    else if (lastSync) await syncStudyReminder(...lastSync);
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
    return remaining.length > 0 || streakAtRisk > 0 ? GENERIC : null;
  }
  // Không trách móc (phản mục tiêu của spec): chỉ nói chuỗi còn giữ được.
  if (streakAtRisk > 0) {
    return {
      title: tr('Giữ chuỗi {0} ngày', streakAtRisk),
      body:
        remaining.length > 0
          ? remaining.join(' · ')
          : tr('Ôn vài thẻ hoặc làm một bài luyện tập để giữ chuỗi.'),
    };
  }
  if (remaining.length === 0) return null;
  return { title: tr('Còn {0} việc hôm nay', remaining.length), body: remaining.join(' · ') };
}

const GENERIC = { title: tr('Đến giờ học'), body: tr('Mở LEARN để xem việc hôm nay.') };
let lastSync: [remaining: string[], now: undefined, streakAtRisk: number, hour: number] | null =
  null;

/**
 * Gọi khi màn Học biết danh sách việc hôm nay: còn việc (hoặc chuỗi sắp đứt) thì hẹn nhắc lúc `hour` giờ,
 * không thì bỏ lần nhắc đó. Các ngày sau hẹn sẵn bằng câu chung, vì chưa biết việc của ngày ấy.
 */
export async function syncStudyReminder(
  remaining: string[],
  now = new Date(),
  streakAtRisk = 0,
  hour = REMINDER_HOUR,
): Promise<void> {
  lastSync = [remaining, undefined, streakAtRisk, hour];
  const on = !hasServerReviewPush() && (await AsyncStorage.getItem(KEY).catch(() => null)) !== '0'; // mặc định bật
  const at = nextReminderAt(now, hour);
  if (!on) return cancelReminders();
  for (let i = 0; i < REMINDER_DAYS; i++) {
    const day = new Date(at);
    day.setDate(at.getDate() + i);
    const text = i === 0 ? studyReminderText(remaining, now, at, streakAtRisk) : GENERIC;
    if (text) await scheduleAt(reminderId(i), day, text.title, text.body);
    else await cancelScheduled(reminderId(i));
  }
}
