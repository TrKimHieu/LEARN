import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { apiFetch } from '@/lib/api-client';
import { isTesting } from '@/lib/testing-mode';
import { setServerReviewPush } from '@/features/reviews/server-push';

let registered: string | null = null;

/**
 * Đăng ký nhận push (chia sẻ khoá học, AI xong, nhắc ôn). Expo Go không nhận được push từ xa từ
 * SDK 53, Testing không có máy chủ — các trường hợp đó bỏ qua, hộp thông báo vẫn chạy.
 * Gửi kèm múi giờ IANA để máy chủ nhắc ôn đúng 19h địa phương.
 */
export async function registerPushToken(): Promise<void> {
  if ((Platform.OS !== 'android' && Platform.OS !== 'ios') || isTesting()) return;
  if (Constants.executionEnvironment === 'storeClient') return;
  try {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;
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
