import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { apiFetch, readRefreshToken } from '@/lib/api-client';
import { AuthProvider, useAuth, type AuthContextValue } from '../auth-context';

/**
 * Đăng ký xong, người dùng sang app thư lấy mã. Máy có thể tắt hẳn app trong lúc đó: mở lại phải
 * vẫn là màn nhập mã, không phải màn đăng nhập.
 */
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('@/features/notifications/push-registration', () => ({
  unregisterPushToken: jest.fn(async () => undefined),
}));
jest.mock('@/lib/api-client', () => ({
  apiFetch: jest.fn(),
  readRefreshToken: jest.fn(async () => null),
  refreshSession: jest.fn(async () => null),
  setSessionExpiredHandler: jest.fn(),
  storeSession: jest.fn(),
  clearSession: jest.fn(async () => undefined),
  ApiClientError: class extends Error {},
}));

let auth!: AuthContextValue;
let tree: ReactTestRenderer;
function Probe() {
  const value = useAuth();
  useEffect(() => {
    auth = value;
  });
  return null;
}
const openApp = () =>
  act(async () => {
    tree = create(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );
  });
const killApp = () => act(() => tree.unmount());
const register = async () => {
  (apiFetch as jest.Mock).mockResolvedValueOnce({ user: { email: 'ban@vidu.com' } });
  await act(async () => auth.register({} as never));
};

beforeEach(() => {
  mockStore.clear();
  (readRefreshToken as jest.Mock).mockResolvedValue(null);
});

it('tắt app lúc chờ mã, mở lại: vẫn ở màn nhập mã', async () => {
  await openApp();
  await register();
  killApp();
  await openApp();
  expect(auth.pendingEmail).toBe('ban@vidu.com');
  killApp();
});

it.each([
  ['dùng email khác', async () => auth.cancelVerify()],
  [
    'xác minh xong',
    async () => {
      (apiFetch as jest.Mock).mockResolvedValueOnce({ user: { id: 'u1' } });
      await auth.verifyEmail('123456');
    },
  ],
])('%s: mở lại không bị hỏi mã nữa', async (_, leave) => {
  await openApp();
  await register();
  await act(leave);
  killApp();
  await openApp();
  expect(auth.pendingEmail).toBeNull();
  killApp();
});

it('kho khoá hỏng: vẫn đăng ký được', async () => {
  (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('khoá'));
  await openApp();
  await register();
  expect(auth.pendingEmail).toBe('ban@vidu.com');
  killApp();
});
