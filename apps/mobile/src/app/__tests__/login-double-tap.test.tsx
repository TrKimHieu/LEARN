import { act, render, screen, userEvent } from '@testing-library/react-native';
import LoginScreen from '../(auth)/login';

/**
 * TEST CHỐNG BẤM ĐÚP (double-tap) Ở MÀN ĐĂNG NHẬP
 *
 * Tình huống: người dùng bấm "Đăng nhập", mạng chậm nên chưa có kết quả, họ bấm tiếp lần nữa.
 * Mong muốn: server chỉ nhận MỘT lần đăng nhập, và nút bị khoá trong lúc chờ.
 *
 * Cách làm: ta "giả" hàm login (jest.fn) cho nó treo lơ lửng (Promise chưa resolve) để mô phỏng
 * mạng chậm, rồi kiểm tra giao diện sau lần bấm đầu.
 */

// ---- Các "đồ giả" (mock) để màn hình chạy được mà không cần app thật ----
const mockLogin = jest.fn();
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ login: (...a: unknown[]) => mockLogin(...a) }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

async function fill(email: string, password: string) {
  await render(<LoginScreen />);
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Mật khẩu'), password);
}
const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));

beforeEach(() => jest.clearAllMocks());

it('bấm hai lần khi mạng chậm: gọi login đúng 1 lần với dữ liệu đã chuẩn hoá', async () => {
  // Promise treo = mạng chậm, chưa có kết quả.
  let finish!: () => void;
  mockLogin.mockReturnValue(new Promise<void>((res) => (finish = res)));

  await fill('  ban@vidu.com  ', 'matkhau123'); // có khoảng trắng thừa để thử trim()
  await press('Đăng nhập');
  expect(screen.getByRole('button', { name: 'Đang đăng nhập…', busy: true })).toBeDisabled();
  await press('Đang đăng nhập…');

  expect(mockLogin.mock.calls).toEqual([[{ email: 'ban@vidu.com', password: 'matkhau123' }]]);
  await act(async () => finish());
});

it('đăng nhập thất bại: hiện lỗi và mở khoá nút để thử lại', async () => {
  mockLogin.mockRejectedValue(new Error('Sai email hoặc mật khẩu.'));
  await fill('ban@vidu.com', 'matkhau123');
  await press('Đăng nhập');
  expect(await screen.findByText('Sai email hoặc mật khẩu.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();
});

it('dữ liệu không hợp lệ: không gọi login', async () => {
  await fill('khong-phai-email', 'x');
  await press('Đăng nhập');
  expect(mockLogin).not.toHaveBeenCalled();
});
