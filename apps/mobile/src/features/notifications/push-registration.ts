import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { apiFetch } from '@/lib/api-client';
import { setServerReviewPush } from '@/features/reviews/server-push';

let registered: string | null = null;

/**
 * Đăng ký nhận push (chia sẻ khoá học, AI xong, nhắc ôn). Expo Go không nhận được push từ xa từ
 * SDK 53 — bỏ qua, hộp thông báo vẫn chạy.
 * Chưa có quyền thì thôi, không hỏi: hỏi lúc vừa vào app thì người dùng chưa biết để làm gì và dễ từ
 * chối hẳn. Quyền được hỏi khi họ tự bật nhắc học (`useReviewReminder`), xong gọi lại hàm này.
 * Gửi kèm múi giờ IANA để máy chủ nhắc ôn đúng 19h địa phương.
 */
export async function registerPushToken(): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  if (Constants.executionEnvironment === 'storeClient') return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    await apiFetch('/api/v1/push-tokens', {
      method: 'POST',
      body: { token, platform: Platform.OS, timezone },
    });
    registered = token;
    // Máy chủ đã nhắc ôn bằng push: huỷ nhắc cục bộ để không báo trùng.
    await setServerReviewPush(true);
  } catch {
    // Không có push thì người dùng vẫn thấy thông báo trong app — không làm phiền bằng lỗi.
  }
}

/** Đăng xuất: máy này thôi nhận push của tài khoản vừa thoát. */
export async function unregisterPushToken(): Promise<void> {
  const token = registered;
  registered = null;
  if (!token) return;
  await setServerReviewPush(false);
  await apiFetch(`/api/v1/push-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(
    () => undefined,
  );
}
