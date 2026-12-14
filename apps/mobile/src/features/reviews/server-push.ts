import { cancelScheduled } from '@/lib/notifications';

/** Id lịch nhắc ôn cục bộ (`reminder.ts`). */
export const NOTIFY_ID = 'learn.review.due';

/** Máy đã đăng ký push với máy chủ: nhắc ôn do máy chủ gửi, không hẹn nhắc cục bộ nữa. */
let serverPush = false;

export function hasServerReviewPush(): boolean {
  return serverPush;
}

/** Gọi từ đăng ký/huỷ push. Bật thì huỷ ngay lịch nhắc cục bộ đang chờ. */
export async function setServerReviewPush(on: boolean): Promise<void> {
  serverPush = on;
  if (on) await cancelScheduled(NOTIFY_ID);
}
