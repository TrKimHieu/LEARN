import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Thông báo cục bộ (D1). Từ chối quyền thì mọi tính năng vẫn chạy,
 * chỉ thiếu thông báo. Bản web xem thử không lên lịch gì.
 */
const supported = Platform.OS !== 'web';

/** Gọi một lần lúc app chạy: thiếu nó thì thông báo tới lúc đang mở app bị hệ điều hành nuốt mất. */
export function showWhileOpen(): void {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Người dùng bấm một thông báo, kể cả lần bấm đã khởi động app. Trả về hàm gỡ. */
export function onNotificationTap(open: (url: unknown) => void): () => void {
  if (!supported) return () => undefined;
  const take = (res: Notifications.NotificationResponse) => {
    // Hệ điều hành giữ lần bấm cuối: không xoá thì lần mở app sau lại nhảy tới đó.
    Notifications.clearLastNotificationResponse();
    open(res.notification.request.content.data?.url);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) take(last);
  const sub = Notifications.addNotificationResponseReceivedListener(take);
  return () => sub.remove();
}

/** Đã được phép thông báo chưa; chỉ xem, không hỏi. */
export async function hasNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Hỏi quyền khi người dùng tự bật tính năng; đã từ chối thì không hỏi lại. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Lên lịch một thông báo theo id cố định; gọi lại cùng id thì thay lịch cũ. */
export async function scheduleAt(
  id: string,
  date: Date,
  title: string,
  body: string,
): Promise<void> {
  if (!supported) return;
  await cancelScheduled(id);
  if (date.getTime() <= Date.now()) return;
  // Android tự bật hộp xin quyền khi app tạo thông báo đầu tiên: chưa có quyền thì đừng tạo.
  if (!(await hasNotificationPermission())) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch {
    // Không có quyền hoặc hệ điều hành từ chối: bỏ qua, app vẫn chạy.
  }
}

export async function cancelScheduled(id: string): Promise<void> {
  if (!supported) return;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}
