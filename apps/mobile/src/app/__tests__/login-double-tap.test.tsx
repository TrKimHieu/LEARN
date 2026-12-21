import { act, create, type ReactTestRenderer } from 'react-test-renderer';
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
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

// ---- Hàm tiện ích ----
const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<LoginScreen />);
  });
  return r;
};

/** Tìm ô nhập theo nhãn rồi gõ chữ vào (giống người dùng gõ phím). */
const type = (r: ReactTestRenderer, label: string, text: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function')
      .props.onChangeText(text),
  );

/** Tìm nút "Đăng nhập" hoặc "Đang đăng nhập…" (nhãn đổi theo trạng thái). */
const loginButton = (r: ReactTestRenderer) =>
  r.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole === 'button' &&
      /đăng nhập/i.test(String(n.props.accessibilityLabel)),
  );

beforeEach(() => jest.clearAllMocks());

it('bấm Đăng nhập: gọi login đúng 1 lần với dữ liệu đã chuẩn hoá, rồi khoá nút', async () => {
  // Promise treo = mạng chậm, chưa có kết quả.
  let finish!: () => void;
  mockLogin.mockReturnValue(new Promise<void>((res) => (finish = res)));

  const r = render();
  type(r, 'Email', '  ban@vidu.com  '); // có khoảng trắng thừa để thử trim()
  type(r, 'Mật khẩu', 'matkhau123');

  // Lần bấm thứ nhất.
  await act(async () => {
    loginButton(r).props.onPress();
  });

  expect(mockLogin).toHaveBeenCalledTimes(1);
  expect(mockLogin).toHaveBeenCalledWith({ email: 'ban@vidu.com', password: 'matkhau123' });

  // Trong lúc chờ: nhãn đổi và nút bị khoá. Pressable thật KHÔNG nhận lần chạm thứ hai khi disabled,
  // nên kiểm tra "disabled" chính là kiểm tra bấm đúp bị chặn.
  const btn = loginButton(r);
  expect(btn.props.accessibilityLabel).toBe('Đang đăng nhập…');
  expect(btn.props.disabled).toBe(true);
  expect(btn.props['aria-busy']).toBe(true);

  // Dọn dẹp: cho promise kết thúc để test không treo.
  await act(async () => finish());
});

it('đăng nhập thất bại: hiện lỗi và mở khoá nút để thử lại', async () => {
  mockLogin.mockRejectedValue(new Error('Sai email hoặc mật khẩu.'));

  const r = render();
  type(r, 'Email', 'ban@vidu.com');
  type(r, 'Mật khẩu', 'matkhau123');
  await act(async () => {
    loginButton(r).props.onPress();
  });

  const btn = loginButton(r);
  expect(btn.props.disabled).toBe(false); // mở khoá lại
  expect(JSON.stringify(r.toJSON())).toContain('Sai email hoặc mật khẩu.');
});

it('dữ liệu không hợp lệ: không gọi login', async () => {
  const r = render();
  type(r, 'Email', 'khong-phai-email');
  type(r, 'Mật khẩu', 'x');
  await act(async () => {
    loginButton(r).props.onPress();
  });
  expect(mockLogin).not.toHaveBeenCalled();
});
