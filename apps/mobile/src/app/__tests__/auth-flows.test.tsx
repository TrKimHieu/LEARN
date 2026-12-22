import { Alert } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import RegisterScreen from '../(auth)/register';
import ResetPasswordScreen from '../(auth)/reset-password';
import VerifyEmailScreen from '../verify-email';
import DeleteAccountScreen from '../delete-account';
import { ApiClientError } from '@/lib/api-client';

/**
 * TEST CÁC LUỒNG AUTH PHỤ (AUTH-12, AUTH-13, AUTH-15): đăng ký, xác minh email, đặt lại mật khẩu,
 * xoá tài khoản. Cùng một cách làm với login-double-tap.test.tsx: giả `useAuth` và API.
 */

const mockAuth = {
  register: jest.fn(),
  verifyEmail: jest.fn(),
  deleteAccount: jest.fn(),
  cancelVerify: jest.fn(),
  logout: jest.fn(),
  pendingEmail: 'ban@vidu.com' as string | null,
  user: null,
  testing: false,
};
jest.mock('@/features/auth/auth-context', () => ({ useAuth: () => mockAuth }));
const mockResetMutate = jest.fn();
jest.mock('@/features/auth/auth-api', () => ({
  useResetPassword: () => ({ mutateAsync: mockResetMutate, reset: jest.fn(), error: null, isPending: false }),
}));
const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));
let mockParams: Record<string, string> = {};
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/lib/config', () => ({ config: { apiUrl: 'https://api.test', environment: 'development' } }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/theme/theme', () => ({ usePalette: () => jest.requireActual('@/theme/tokens').light }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
};
const text = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
const type = (r: ReactTestRenderer, label: string, value: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function')
      .props.onChangeText(value),
  );
const press = async (r: ReactTestRenderer, label: string) =>
  act(async () => {
    r.root
      .find((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress();
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockAuth.pendingEmail = 'ban@vidu.com';
  mockAuth.testing = false;
});

describe('Đăng ký', () => {
  const fill = (r: ReactTestRenderer, pw = 'matkhau123') => {
    type(r, 'Tên hiển thị', '  Linh  ');
    type(r, 'Email', '  ban@vidu.com ');
    type(r, 'Mật khẩu', pw);
  };

  it('dữ liệu hợp lệ: gọi register với dữ liệu đã chuẩn hoá', async () => {
    mockAuth.register.mockResolvedValue(undefined);
    const r = render(<RegisterScreen />);
    fill(r);
    await press(r, 'Tạo tài khoản');
    expect(mockAuth.register).toHaveBeenCalledTimes(1);
    expect(mockAuth.register).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: 'Linh', email: 'ban@vidu.com', password: 'matkhau123' }),
    );
  });

  it('mật khẩu ngắn: báo lỗi ở ô mật khẩu, không gọi server', async () => {
    const r = render(<RegisterScreen />);
    fill(r, '123');
    await press(r, 'Tạo tài khoản');
    expect(mockAuth.register).not.toHaveBeenCalled();
    expect(text(r)).toContain('Mật khẩu cần ít nhất 8 ký tự.');
  });

  it('email bỏ trống thì nhắc nhập, sai dạng thì báo không hợp lệ', async () => {
    const r = render(<RegisterScreen />);
    fill(r);
    type(r, 'Email', '  ');
    await press(r, 'Tạo tài khoản');
    expect(text(r)).toContain('Vui lòng nhập email.');
    type(r, 'Email', 'ban');
    await press(r, 'Tạo tài khoản');
    expect(text(r)).toContain('Email không hợp lệ.');
    expect(mockAuth.register).not.toHaveBeenCalled();
  });

  it('server báo lỗi (email đã dùng): hiện lỗi và mở khoá nút', async () => {
    mockAuth.register.mockRejectedValue(new ApiClientError(409, 'EMAIL_TAKEN', 'Email đã được dùng.'));
    const r = render(<RegisterScreen />);
    fill(r);
    await press(r, 'Tạo tài khoản');
    expect(text(r)).toContain('Email đã được dùng.');
    const btn = r.root.find((n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Tạo tài khoản');
    expect(btn.props.disabled).toBe(false);
  });
});

describe('Xác minh email', () => {
  it('mã chưa đủ 6 số: báo lỗi, không gọi server', async () => {
    const r = render(<VerifyEmailScreen />);
    type(r, 'Mã xác minh', '123');
    await press(r, 'Xác minh');
    expect(mockAuth.verifyEmail).not.toHaveBeenCalled();
    expect(text(r)).toContain('Mã gồm 6 chữ số.');
  });

  it('ô mã chỉ nhận chữ số, tối đa 6 ký tự', async () => {
    mockAuth.verifyEmail.mockResolvedValue(undefined);
    const r = render(<VerifyEmailScreen />);
    type(r, 'Mã xác minh', '12a3-456789');
    await press(r, 'Xác minh');
    expect(mockAuth.verifyEmail).toHaveBeenCalledWith('123456');
  });

  it('mã sai: hiện lỗi từ server', async () => {
    mockAuth.verifyEmail.mockRejectedValue(new ApiClientError(400, 'BAD_CODE', 'Mã không đúng.'));
    const r = render(<VerifyEmailScreen />);
    type(r, 'Mã xác minh', '111111');
    await press(r, 'Xác minh');
    expect(text(r)).toContain('Mã không đúng.');
  });

  it('gửi lại mã: gọi đúng endpoint với email đang chờ và báo đã gửi', async () => {
    mockApiFetch.mockResolvedValue(undefined);
    const r = render(<VerifyEmailScreen />);
    await act(async () => {
      r.root.find((n) => n.props.children === 'Gửi lại mã' && typeof n.props.onPress === 'function').props.onPress();
    });
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/auth/verify-email/send', {
      method: 'POST',
      body: { email: 'ban@vidu.com' },
    });
    expect(text(r)).toContain('Đã gửi mã mới');
  });
});

describe('Đặt lại mật khẩu', () => {
  const TOKEN = 'a'.repeat(43);

  it('thiếu mã trong đường dẫn: không hiện form, gợi ý xin đường dẫn mới', () => {
    const r = render(<ResetPasswordScreen />);
    expect(text(r)).toContain('Đường dẫn không đầy đủ');
    expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Mật khẩu mới')).toHaveLength(0);
  });

  it('hai mật khẩu không khớp: báo lỗi, không gọi server', async () => {
    mockParams = { token: TOKEN };
    const r = render(<ResetPasswordScreen />);
    type(r, 'Mật khẩu mới', 'matkhau123');
    type(r, 'Nhập lại mật khẩu mới', 'matkhau456');
    await press(r, 'Đặt mật khẩu mới');
    expect(mockResetMutate).not.toHaveBeenCalled();
    expect(text(r)).toContain('Hai mật khẩu chưa khớp.');
  });

  it('mật khẩu dưới 8 ký tự: báo lỗi', async () => {
    mockParams = { token: TOKEN };
    const r = render(<ResetPasswordScreen />);
    type(r, 'Mật khẩu mới', '123');
    type(r, 'Nhập lại mật khẩu mới', '123');
    await press(r, 'Đặt mật khẩu mới');
    expect(mockResetMutate).not.toHaveBeenCalled();
    expect(text(r)).toContain('Mật khẩu cần ít nhất 8 ký tự.');
  });

  it('khớp và hợp lệ: gọi server với mã + mật khẩu mới, rồi báo thành công', async () => {
    mockParams = { token: TOKEN };
    mockResetMutate.mockResolvedValue(undefined);
    const r = render(<ResetPasswordScreen />);
    type(r, 'Mật khẩu mới', 'matkhau123');
    type(r, 'Nhập lại mật khẩu mới', 'matkhau123');
    await press(r, 'Đặt mật khẩu mới');
    expect(mockResetMutate).toHaveBeenCalledWith({ token: TOKEN, newPassword: 'matkhau123' });
    expect(text(r)).toContain('Đã đặt mật khẩu mới');
  });
});

describe('Xoá tài khoản', () => {
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alert.mockRestore());

  /** Bấm nút trong hộp xác nhận như người dùng. */
  const confirmDialog = async (text: string) => {
    const buttons = alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[];
    await act(async () => buttons.find((b) => b.text === text)!.onPress?.());
  };

  it('chưa nhập mật khẩu: báo lỗi, không hiện hộp xác nhận', async () => {
    const r = render(<DeleteAccountScreen />);
    await press(r, 'Xoá tài khoản');
    expect(alert).not.toHaveBeenCalled();
    expect(text(r)).toContain('Nhập mật khẩu để xác nhận.');
  });

  it('có hộp xác nhận; bấm Huỷ thì không xoá', async () => {
    const r = render(<DeleteAccountScreen />);
    type(r, 'Mật khẩu', 'matkhau123');
    await press(r, 'Xoá tài khoản');
    expect(alert).toHaveBeenCalledTimes(1);
    await confirmDialog('Huỷ');
    expect(mockAuth.deleteAccount).not.toHaveBeenCalled();
  });

  it('xác nhận: gọi deleteAccount với mật khẩu đã nhập', async () => {
    mockAuth.deleteAccount.mockResolvedValue(undefined);
    const r = render(<DeleteAccountScreen />);
    type(r, 'Mật khẩu', 'matkhau123');
    await press(r, 'Xoá tài khoản');
    await confirmDialog('Xoá tài khoản');
    expect(mockAuth.deleteAccount).toHaveBeenCalledWith('matkhau123');
  });

  it('sai mật khẩu (401): báo "Mật khẩu không đúng."', async () => {
    mockAuth.deleteAccount.mockRejectedValue(new ApiClientError(401, 'UNAUTHORIZED', 'x'));
    const r = render(<DeleteAccountScreen />);
    type(r, 'Mật khẩu', 'sai');
    await press(r, 'Xoá tài khoản');
    await confirmDialog('Xoá tài khoản');
    expect(text(r)).toContain('Mật khẩu không đúng.');
  });

  it('chế độ Testing: không có form xoá', () => {
    mockAuth.testing = true;
    const r = render(<DeleteAccountScreen />);
    expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Mật khẩu')).toHaveLength(0);
    expect(text(r)).toContain('chế độ Testing');
  });
});
