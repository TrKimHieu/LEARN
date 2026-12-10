import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { apiFetch } from '@/lib/api-client';
import { isTesting } from '@/lib/testing-mode';

let registered: string | null = null;

/**
 * Đăng ký nhận push (chia sẻ khoá học). Expo Go không nhận được push từ xa từ SDK 53, Testing không
 * có máy chủ, iOS chưa có tài khoản Apple Developer — các trường hợp đó bỏ qua, hộp thông báo vẫn chạy.
 */
export async function registerPushToken(): Promise<void> {
  if (Platform.OS !== 'android' || isTesting()) return;
  if (Constants.executionEnvironment === 'storeClient') return;
  try {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await apiFetch('/api/v1/push-tokens', { method: 'POST', body: { token, platform: 'android' } });
    registered = token;
  } catch {
    // Không có push thì người dùng vẫn thấy thông báo trong app — không làm phiền bằng lỗi.
  }
}

/** Đăng xuất: máy này thôi nhận push của tài khoản vừa thoát. */
export async function unregisterPushToken(): Promise<void> {
  const token = registered;
  registered = null;
  if (!token) return;
  await apiFetch(`/api/v1/push-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(
    () => undefined,
  );
}
