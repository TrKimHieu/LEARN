import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { AuthProvider, useAuth, type AuthContextValue } from '../auth-context';
import {
  apiFetch,
  clearSession,
  readRefreshToken,
  refreshSession,
  setSessionExpiredHandler,
} from '@/lib/api-client';
import { writeLastUser } from '@/lib/last-user';
import { clearWidget } from '@/features/widget/widget';

/**
 * TEST ĐĂNG XUẤT / ĐỔI TÀI KHOẢN: DỮ LIỆU CỦA NGƯỜI CŨ PHẢI BIẾN MẤT
 *
 * Rủi ro bảo mật: người A đăng xuất, người B đăng nhập trên cùng máy nhưng vẫn thấy khoá học,
 * tiến độ... của A còn nằm trong cache của React Query.
 * Mong muốn: đăng xuất (kể cả khi mất mạng hoặc phiên hết hạn) → xoá token, xoá "người dùng gần
 * nhất", xoá sạch cache dữ liệu.
 */

const userA = {
  id: 'uA',
  displayName: 'A',
  email: 'a@example.com',
  role: 'LEARNER',
  emailVerifiedAt: 'x',
};
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('@/lib/last-user', () => ({
  readLastUser: jest.fn(),
  writeLastUser: jest.fn(),
  readPendingEmail: jest.fn(async () => null),
  writePendingEmail: jest.fn(),
}));
jest.mock('@/features/widget/widget', () => ({ clearWidget: jest.fn() }));
jest.mock('@/features/notifications/push-registration', () => ({
  unregisterPushToken: jest.fn(async () => undefined),
}));
jest.mock('@/lib/api-client', () => ({
  apiFetch: jest.fn(),
  readRefreshToken: jest.fn(async () => 'refresh-token'),
  refreshSession: jest.fn(async () => ({ user: userA })),
  setSessionExpiredHandler: jest.fn(),
  storeSession: jest.fn(),
  clearSession: jest.fn(async () => undefined),
  ApiClientError: class extends Error {},
}));

/** Dựng AuthProvider với cache đã có dữ liệu của người A, trả về auth + client để kiểm tra. */
async function setup() {
  const client = new QueryClient();
  client.setQueryData(['courses'], [{ id: 'c1', title: 'Khoá riêng của A' }]);
  client.setQueryData(['progress'], { xp: 999 });
  let auth!: AuthContextValue;
  function Probe() {
    auth = useAuth();
    return null;
  }
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>,
    );
  });
  return { client, getAuth: () => auth, unmount: () => act(() => tree.unmount()) };
}

beforeEach(() => jest.clearAllMocks());

it('đăng xuất: gọi server, xoá token, xoá người dùng gần nhất và xoá sạch cache', async () => {
  (apiFetch as jest.Mock).mockResolvedValue(undefined);
  const { client, getAuth, unmount } = await setup();
  expect(getAuth().status).toBe('authed');
  expect(client.getQueryData(['courses'])).toBeDefined(); // trước: có dữ liệu của A

  await act(async () => getAuth().logout());

  expect(apiFetch).toHaveBeenCalledWith('/api/v1/auth/logout', {
    method: 'POST',
    body: { refreshToken: 'refresh-token' },
  });
  expect(clearSession).toHaveBeenCalled(); // token bị xoá khỏi máy
  expect(writeLastUser).toHaveBeenLastCalledWith(null);
  expect(getAuth().status).toBe('guest');
  expect(getAuth().user).toBeNull();
  // Quan trọng nhất: người B vào sau không thấy gì của A.
  expect(client.getQueryData(['courses'])).toBeUndefined();
  expect(client.getQueryData(['progress'])).toBeUndefined();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  unmount();
});

it('đăng xuất lúc mất mạng: server không trả lời vẫn xoá sạch trên máy', async () => {
  (apiFetch as jest.Mock).mockRejectedValue(new Error('network'));
  const { client, getAuth, unmount } = await setup();

  await act(async () => getAuth().logout());

  expect(clearSession).toHaveBeenCalled();
  expect(getAuth().status).toBe('guest');
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  unmount();
});

it('phiên hết hạn (server từ chối refresh): cũng đưa về khách và xoá cache', async () => {
  const { client, getAuth, unmount } = await setup();
  // AuthProvider đăng ký hàm xử lý "hết phiên" với api-client; ta gọi nó như api-client sẽ làm.
  const onExpired = (setSessionExpiredHandler as jest.Mock).mock.calls
    .map((c) => c[0])
    .filter(Boolean)
    .pop() as () => void;

  await act(async () => onExpired());

  expect(getAuth().status).toBe('guest');
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  unmount();
});

it('mở app mà phiên đã hết hạn: xoá cache và widget của người cũ', async () => {
  (readRefreshToken as jest.Mock)
    .mockResolvedValueOnce('refresh-token')
    .mockResolvedValueOnce(null);
  (refreshSession as jest.Mock).mockResolvedValueOnce(null);
  const { client, getAuth, unmount } = await setup();
  expect(getAuth().status).toBe('guest');
  expect(clearWidget).toHaveBeenCalled();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  unmount();
});

it('mở app không còn phiên nào: widget cũng không giữ số liệu cũ', async () => {
  (readRefreshToken as jest.Mock).mockResolvedValueOnce(null);
  const { getAuth, unmount } = await setup();
  expect(getAuth().status).toBe('guest');
  expect(clearWidget).toHaveBeenCalled();
  unmount();
});

it('đăng xuất mọi thiết bị lúc mất mạng: báo lỗi, không giả vờ đã xong và không xoá gì trên máy', async () => {
  (apiFetch as jest.Mock).mockRejectedValue(new Error('network'));
  const { client, getAuth, unmount } = await setup();
  const wipe = jest.fn(async () => undefined);
  await act(async () => {
    await expect(getAuth().logoutAll(wipe)).rejects.toThrow('network');
  });
  expect(wipe).not.toHaveBeenCalled();
  expect(clearSession).not.toHaveBeenCalled();
  expect(getAuth().status).toBe('authed');
  expect(client.getQueryData(['courses'])).toBeDefined();
  unmount();
});

it('xoá tài khoản: máy chủ xoá xong mới dọn dữ liệu trên máy; sai mật khẩu thì giữ nguyên', async () => {
  const { getAuth, unmount } = await setup();
  const wipe = jest.fn(async () => undefined);
  (apiFetch as jest.Mock).mockRejectedValueOnce(new Error('401'));
  await act(async () => {
    await expect(getAuth().deleteAccount('sai', wipe)).rejects.toThrow('401');
  });
  expect(wipe).not.toHaveBeenCalled();
  (apiFetch as jest.Mock).mockResolvedValue(undefined);
  await act(async () => getAuth().deleteAccount('dung', wipe));
  expect(wipe).toHaveBeenCalledTimes(1);
  expect(getAuth().status).toBe('guest');
  unmount();
});
