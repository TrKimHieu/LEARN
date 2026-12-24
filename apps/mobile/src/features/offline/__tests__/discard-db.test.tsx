import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { OfflineProvider, useOffline } from '../offline-provider';
import { dbNameFor } from '@/lib/db/scope';
import { deleteAccountDb, openAccountDb } from '@/lib/db/sqlite';
import { deleteSourceDir } from '@/lib/source-files';
import { queueOrSend } from '@/lib/offline/outbox';
import { setServerDisconnected } from '@/lib/server-connection';

/**
 * TEST CÁCH LY DỮ LIỆU THEO TÀI KHOẢN TRÊN Ổ ĐĨA (NET-03, AUTH-11)
 *
 * Mỗi tài khoản có MỘT file SQLite riêng. Cần đảm bảo:
 *  - đổi tài khoản thì mở file khác và ĐÓNG file cũ (không đọc nhầm cache của người trước);
 *  - đăng xuất hẳn (`discard`) thì XOÁ file DB và thư mục tệp gốc của tài khoản đó;
 *  - sau khi đăng xuất không còn "ống" hàng chờ: thao tác mới không bị ghi vào DB cũ.
 */

let mockUserId: string | null = 'uA';
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: mockUserId ? { id: mockUserId } : null }),
}));
jest.mock('@/lib/config', () => ({ config: { environment: 'development', apiUrl: 'https://api.test' } }));
jest.mock('@/lib/server-meta', () => ({ APP_VERSION: '1.0.0' }));
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: jest.fn().mockResolvedValue(undefined),
}));
const mockClose = jest.fn(async () => undefined);
jest.mock('@/lib/db/sqlite', () => ({
  openAccountDb: jest.fn(async () => ({
    kv: { get: async () => null, set: async () => undefined, remove: async () => undefined },
    outbox: { count: async () => 0, list: async () => [], add: jest.fn(async () => undefined) },
    sourceFiles: {},
    close: mockClose,
  })),
  deleteAccountDb: jest.fn(async () => undefined),
}));
jest.mock('@/lib/source-files', () => ({ deleteSourceDir: jest.fn() }));

const nameOf = (userId: string) =>
  dbNameFor({ environment: 'development', origin: 'https://api.test', userId });

const mockProbe = jest.fn(async () => 'ok');

async function mount() {
  const client = new QueryClient();
  let offline!: ReturnType<typeof useOffline>;
  function Probe() {
    offline = useOffline();
    useQuery({ queryKey: ['probe'], queryFn: mockProbe, retry: false });
    return null;
  }
  const tree = () => (
    <QueryClientProvider client={client}>
      <OfflineProvider>
        <Probe />
      </OfflineProvider>
    </QueryClientProvider>
  );
  let r!: ReturnType<typeof create>;
  await act(async () => {
    r = create(tree());
  });
  return {
    getOffline: () => offline,
    rerender: () => act(async () => r.update(tree())),
    unmount: () => {
      act(() => r.unmount());
      client.clear();
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = 'uA';
});

it('mở đúng file DB của tài khoản đang đăng nhập', async () => {
  const { unmount } = await mount();
  expect(openAccountDb).toHaveBeenCalledTimes(1);
  expect(openAccountDb).toHaveBeenCalledWith(nameOf('uA'));
  unmount();
});

it('tên file DB của hai tài khoản khác nhau', () => {
  expect(nameOf('uA')).not.toBe(nameOf('uB'));
});

it('đổi sang tài khoản B: đóng DB của A rồi mở DB của B', async () => {
  const { rerender, unmount } = await mount();
  mockUserId = 'uB';
  await rerender();
  expect(mockClose).toHaveBeenCalledTimes(1); // đã đóng DB của A
  expect(openAccountDb).toHaveBeenLastCalledWith(nameOf('uB'));
  expect(deleteAccountDb).not.toHaveBeenCalled(); // đổi tài khoản không phải xoá dữ liệu
  unmount();
});

it('discard (đăng xuất hẳn): đóng, xoá file DB và thư mục tệp gốc của tài khoản', async () => {
  const { getOffline, unmount } = await mount();
  await act(async () => getOffline().discard());

  expect(mockClose).toHaveBeenCalled();
  expect(deleteAccountDb).toHaveBeenCalledWith(nameOf('uA'));
  expect(deleteSourceDir).toHaveBeenCalledWith(nameOf('uA'));
  expect(getOffline().sources).toBeNull();
  expect(getOffline().kv).toBeNull();
  unmount();
});

it('discard khi chưa mở DB nào: không xoá gì, không lỗi', async () => {
  mockUserId = null;
  const { getOffline, unmount } = await mount();
  await act(async () => getOffline().discard());
  expect(deleteAccountDb).not.toHaveBeenCalled();
  unmount();
});

it('sau discard: thao tác mất mạng không còn được xếp vào DB cũ', async () => {
  const { getOffline, unmount } = await mount();
  await act(async () => getOffline().discard());

  const net = Object.assign(new Error('x'), {});
  await expect(
    queueOrSend({ method: 'POST', path: '/api/v1/lessons/l1/exercise/submit' }, () => Promise.reject(net)),
  ).rejects.toBe(net); // không có sink nên lỗi được ném lại thay vì xếp hàng
  unmount();
});

it('máy chủ sống lại khi máy vẫn có mạng: gửi hàng chờ ngay', async () => {
  const { unmount } = await mount();
  const db = await jest.mocked(openAccountDb).mock.results[0]!.value;
  const list = jest.spyOn(db.outbox, 'list');
  await act(async () => setServerDisconnected(true));
  expect(list).not.toHaveBeenCalled();
  await act(async () => setServerDisconnected(false));
  expect(list).toHaveBeenCalled();
  unmount();
});

it('máy chủ sống lại: phần đang báo lỗi trên màn tự tải lại', async () => {
  mockProbe.mockRejectedValueOnce(new Error('503'));
  await act(async () => setServerDisconnected(true));
  const { unmount } = await mount();
  expect(mockProbe).toHaveBeenCalledTimes(1);
  await act(async () => setServerDisconnected(false));
  expect(mockProbe).toHaveBeenCalledTimes(2);
  unmount();
});
