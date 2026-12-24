import { onlineManager } from '@tanstack/react-query';
import { Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isServerDisconnected, setServerDisconnected } from '@/lib/server-connection';
import { ServerConnectionScreen } from '../server-connection-screen';

let mockStatus = 'authed';
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: mockStatus,
    retry: jest.fn(),
  }),
}));
const mockFetch = jest.fn(() => Promise.resolve());
jest.mock('@/lib/api-client', () => ({ apiFetch: () => mockFetch() }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui', () => ({ Button: () => null, Txt: () => null }));
jest.mock('@/features/exercises/components/action-bar', () => ({ ActionBar: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

afterEach(() =>
  act(() => {
    onlineManager.setOnline(true);
    setServerDisconnected(false);
  }),
);

it.each([
  ['authed', false, false], // chế độ offline: không che màn đang làm
  ['authed', true, false], // máy chủ hỏng: vẫn học tiếp bằng dữ liệu trên máy, nhãn nhỏ báo
  ['guest', false, true], // chưa đăng nhập thì không làm được gì khi offline
])('%s, online=%s: hiện màn mất kết nối = %s', async (status, online, visible) => {
  mockStatus = status;
  let r!: ReactTestRenderer;
  await act(async () => {
    onlineManager.setOnline(online);
    r = create(<ServerConnectionScreen />);
  });
  await act(async () => setServerDisconnected(true));
  expect(r.root.findByType(Modal).props.visible).toBe(visible);
  act(() => r.unmount());
});

it('có mạng lại thì tự đóng, không bắt bấm Thử lại', async () => {
  jest.useFakeTimers();
  mockStatus = 'guest';
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<ServerConnectionScreen />);
  });
  mockFetch.mockRejectedValue(new Error('mạng'));
  await act(async () => setServerDisconnected(true));
  await act(async () => jest.advanceTimersByTime(5000));
  expect(r.root.findByType(Modal).props.visible).toBe(true);
  mockFetch.mockResolvedValue(undefined);
  await act(async () => jest.advanceTimersByTime(5000));
  expect(r.root.findByType(Modal).props.visible).toBe(false);
  act(() => r.unmount());
  jest.useRealTimers();
});

it('đã đăng nhập: máy chủ sống lại thì tự hết báo mất kết nối', async () => {
  jest.useFakeTimers();
  mockStatus = 'authed';
  mockFetch.mockResolvedValue(undefined);
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<ServerConnectionScreen />);
  });
  await act(async () => setServerDisconnected(true));
  await act(async () => jest.advanceTimersByTime(5000));
  const still = isServerDisconnected();
  act(() => r.unmount());
  jest.useRealTimers();
  expect(still).toBe(false);
});
