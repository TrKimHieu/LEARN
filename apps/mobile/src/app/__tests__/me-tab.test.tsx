import { Alert, Linking } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import MeScreen from '../(tabs)/me';
import SettingsScreen from '../settings';

const mockPush = jest.fn();
const mockRedirect = jest.fn((_: unknown) => null);
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a) },
  Redirect: (p: { href: unknown }) => mockRedirect(p.href),
}));
let mockRole = 'LEARNER';
const mockLogout = jest.fn();
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: { role: mockRole, displayName: 'Hiếu', email: 'a@vidu.com' },
    logout: mockLogout,
  }),
}));
const mockEndSession = jest.fn();
jest.mock('@/features/auth/use-end-session', () => ({ useEndSession: () => mockEndSession }));
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: { balance: 12 } }),
}));
jest.mock('@/features/notifications/notifications-api', () => ({
  useNotifications: () => ({ data: { unread: 2 } }),
}));
jest.mock('@/features/reviews/components/review-entry', () => ({ ReminderToggle: () => null }));
jest.mock('@/features/settings/components/theme-picker', () => ({ ThemePicker: () => null }));
jest.mock('@/lib/server-meta', () => ({
  APP_VERSION: '1.0.0',
  useServerMeta: () => ({ meta: null, contractsDiffer: false }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<MeScreen />);
  });
  return r;
};
const buttons = (r: ReactTestRenderer, label: string) =>
  r.root.findAll(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
const press = (r: ReactTestRenderer, label: string) =>
  act(() => buttons(r, label)[0]!.props.onPress());

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'LEARNER';
});

it('các mục mở đúng màn', () => {
  const r = render();
  for (const [label, href] of [
    ['Thông báo, 2 chưa đọc', '/notifications'],
    ['Dung lượng', '/storage'],
    ['Hồ sơ Hiếu', '/account'],
  ]) {
    press(r, label!);
    expect(mockPush).toHaveBeenLastCalledWith(href);
  }
});

it('điều khoản và quyền riêng tư mở thẳng trang web, không qua màn trung gian', () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const r = render();
  press(r, 'Điều khoản sử dụng');
  expect(open).toHaveBeenLastCalledWith(expect.stringMatching(/\/terms$/));
  press(r, 'Chính sách quyền riêng tư');
  expect(open).toHaveBeenLastCalledWith(expect.stringMatching(/\/privacy$/));
});

it('Quản trị chỉ hiện với ADMIN', () => {
  expect(buttons(render(), 'Quản trị')).toHaveLength(0);
  mockRole = 'ADMIN';
  expect(buttons(render(), 'Quản trị').length).toBeGreaterThan(0);
});

it('Đăng xuất đi qua useEndSession', () => {
  const r = render();
  act(() =>
    r.root
      .findAll((n) => n.props.label === 'Đăng xuất' && typeof n.props.onPress === 'function')[0]!
      .props.onPress(),
  );
  expect(mockEndSession).toHaveBeenCalledWith(mockLogout);
});

it('/settings chuyển sang tab Hồ sơ', () => {
  act(() => {
    create(<SettingsScreen />);
  });
  expect(mockRedirect).toHaveBeenCalledWith('/me');
});

it('Trợ giúp mở thư gửi sẵn địa chỉ và phiên bản; máy không có app thư thì hiện địa chỉ', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const r = render();
  await act(async () => press(r, 'Trợ giúp'));
  const url = open.mock.calls.at(-1)![0];
  expect(url).toMatch(/^mailto:[^?]+@[^?]+\?subject=/);
  expect(decodeURIComponent(url)).toContain('1.0.0');
  expect(alert).not.toHaveBeenCalled();
  open.mockRejectedValueOnce(new Error('no mail'));
  await act(async () => press(r, 'Trợ giúp'));
  expect(alert.mock.calls[0]!.join(' ')).toContain('@');
});
