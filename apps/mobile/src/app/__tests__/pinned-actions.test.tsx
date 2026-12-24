import { Alert, ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SessionDone } from '@/components/session-done';
import { Button } from '@/components/ui';
import DeleteAccountScreen from '../delete-account';
import ChangePasswordScreen from '../settings-password';
import WelcomeScreen from '../welcome';

/** Màn ngắn: nút chính ghim dưới đáy, không nằm lơ lửng giữa vùng cuộn. */

jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { displayName: 'An' }, deleteAccount: jest.fn() }),
}));
const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
  storeSession: jest.fn(),
}));
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), replace: jest.fn(), push: jest.fn() },
}));
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
}));
jest.mock('@/lib/feedback', () => ({ playFeedback: jest.fn() }));
jest.mock('@/features/me/goal-picker', () => ({ GoalPicker: () => null }));
jest.mock('@/features/reviews/components/review-entry', () => ({ ReminderToggle: () => null }));
jest.mock('@/components/celebrate', () => ({ Confetti: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => true }));

let tree: ReactTestRenderer;
const render = (el: React.ReactElement) =>
  act(() => {
    tree = create(el);
  });
afterEach(() => act(() => tree.unmount()));

const labels = (root: ReactTestRenderer['root']) =>
  root.findAllByType(Button).map((b) => b.props.label as string);

it.each([
  ['đổi mật khẩu', <ChangePasswordScreen key="p" />, 'Đổi mật khẩu'],
  ['xoá tài khoản', <DeleteAccountScreen key="d" />, 'Xoá tài khoản'],
  ['chào mừng', <WelcomeScreen key="w" />, 'Chọn tài liệu đầu tiên'],
  [
    'xong lượt',
    <SessionDone key="s" title="Xong" description="" action={{ label: 'Về', onPress() {} }} />,
    'Về',
  ],
])('màn %s: nút chính ở ngoài vùng cuộn', (_, el, label) => {
  render(el);
  expect(labels(tree.root)).toContain(label);
  expect(labels(tree.root.findByType(ScrollView))).not.toContain(label);
});

it('đổi mật khẩu xong: hiện popup, bấm Xong thì về màn trước', async () => {
  mockApiFetch.mockResolvedValue({});
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  render(<ChangePasswordScreen />);
  const type = (label: string, v: string) =>
    act(() =>
      tree.root
        .findAll((n) => n.props.label === label && n.props.onChangeText)[0]!
        .props.onChangeText(v),
    );
  type('Mật khẩu hiện tại', 'Cu@12345');
  type('Mật khẩu mới', 'Moi@12345');
  type('Nhập lại mật khẩu mới', 'Moi@12345');
  await act(async () => {
    await tree.root.findByType(Button).props.onPress();
  });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(mockBack).not.toHaveBeenCalled();
  alert.mock.calls[0]![2]![0]!.onPress!();
  expect(mockBack).toHaveBeenCalledTimes(1);
});

it.each([
  ['đổi mật khẩu', <ChangePasswordScreen key="p" />, 'Mật khẩu hiện tại'],
  ['xoá tài khoản', <DeleteAccountScreen key="d" />, 'Nhập mật khẩu để xác nhận'],
])('màn %s: gõ lại thì dòng báo lỗi của ô đó mất', async (_, el, label) => {
  render(el);
  const field = () =>
    tree.root.findAll((n) => n.props.label === label && n.props.onChangeText)[0]!.props;
  await act(async () => {
    await tree.root.findByType(Button).props.onPress();
  });
  expect(field().error).toBeTruthy();
  act(() => field().onChangeText('a'));
  expect(field().error).toBeFalsy();
});
