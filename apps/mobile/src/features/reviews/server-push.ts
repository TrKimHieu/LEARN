import { cancelScheduled } from '@/lib/notifications';

/** Id lịch nhắc ôn cục bộ (`reminder.ts`). */
export const NOTIFY_ID = 'learn.review.due';
/** Hẹn sẵn từng này ngày: bỏ app vài hôm vẫn được nhắc. Mở app lại thì hẹn lại từ đầu. */
export const REMINDER_DAYS = 7;
/** Id của ngày thứ `i` kể từ lần nhắc kế tiếp. */
export const reminderId = (i: number) => (i === 0 ? NOTIFY_ID : `${NOTIFY_ID}.${i}`);

export async function cancelReminders(): Promise<void> {
  await Promise.all(
    Array.from({ length: REMINDER_DAYS }, (_, i) => cancelScheduled(reminderId(i))),
  );
}

/** Máy đã đăng ký push với máy chủ: nhắc ôn do máy chủ gửi, không hẹn nhắc cục bộ nữa. */
let serverPush = false;

export function hasServerReviewPush(): boolean {
  return serverPush;
}

/** Gọi từ đăng ký/huỷ push. Bật thì huỷ ngay lịch nhắc cục bộ đang chờ. */
export async function setServerReviewPush(on: boolean): Promise<void> {
  serverPush = on;
  if (on) await cancelReminders();
}
