import * as N from 'expo-notifications';
import Constants from 'expo-constants';
import { apiFetch } from '@/lib/api-client';
import { isTesting } from '@/lib/testing-mode';
import { Platform } from 'react-native';
import { setServerReviewPush } from '@/features/reviews/server-push';
import { registerPushToken } from '../push-registration';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/features/reviews/server-push', () => ({
  setServerReviewPush: jest.fn(async () => undefined),
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    executionEnvironment: 'standalone',
    expoConfig: { extra: { eas: { projectId: 'p1' } } },
  },
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[abc]' })),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
}));
jest.mock('@/lib/api-client', () => ({ apiFetch: jest.fn(async () => ({})) }));
jest.mock('@/lib/testing-mode', () => ({ isTesting: jest.fn(() => false) }));

const env = Constants as unknown as { executionEnvironment: string };
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
beforeEach(() => {
  jest.clearAllMocks();
  env.executionEnvironment = 'standalone';
  (Platform as { OS: string }).OS = 'android';
});

it('gửi token Expo lên máy chủ ở bản cài thật', async () => {
  await registerPushToken();
  expect(N.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'p1' });
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/push-tokens', {
    method: 'POST',
    body: { token: 'ExponentPushToken[abc]', platform: 'android', timezone: TZ },
  });
  expect(setServerReviewPush).toHaveBeenCalledWith(true);
});

it('đăng ký cả iOS', async () => {
  (Platform as { OS: string }).OS = 'ios';
  await registerPushToken();
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/push-tokens', {
    method: 'POST',
    body: { token: 'ExponentPushToken[abc]', platform: 'ios', timezone: TZ },
  });
});

it('gửi lỗi thì giữ nhắc cục bộ', async () => {
  (apiFetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  await registerPushToken();
  expect(setServerReviewPush).not.toHaveBeenCalled();
});

it('bỏ qua trong Expo Go', async () => {
  env.executionEnvironment = 'storeClient';
  await registerPushToken();
  expect(apiFetch).not.toHaveBeenCalled();
});

it('bỏ qua trong chế độ Testing', async () => {
  (isTesting as jest.Mock).mockReturnValueOnce(true);
  await registerPushToken();
  expect(apiFetch).not.toHaveBeenCalled();
});

it('không quyền thông báo thì không gửi', async () => {
  (N.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
  (N.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
  await registerPushToken();
  expect(apiFetch).not.toHaveBeenCalled();
});
