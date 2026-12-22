import { onlineManager } from '@tanstack/react-query';
import { Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { setServerDisconnected } from '@/lib/server-connection';
import { ServerConnectionScreen } from '../server-connection-screen';

let mockStatus = 'authed';
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    testing: false,
    enterTesting: jest.fn(),
    status: mockStatus,
    retry: jest.fn(),
  }),
}));
jest.mock('@/lib/api-client', () => ({ apiFetch: () => Promise.resolve() }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui', () => ({ Button: () => null, Txt: () => null }));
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
  ['authed', true, true], // có mạng mà máy chủ hỏng: báo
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
