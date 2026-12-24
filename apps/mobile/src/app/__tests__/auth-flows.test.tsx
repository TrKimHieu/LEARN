import { Alert, Keyboard, ScrollView } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import LoginScreen from '../(auth)/login';
import RegisterScreen from '../(auth)/register';
import ForgotPasswordScreen from '../(auth)/forgot-password';
import ResetPasswordScreen from '../(auth)/reset-password';
import VerifyEmailScreen from '../verify-email';
import DeleteAccountScreen from '../delete-account';
import { ApiClientError } from '@/lib/api-client';

/**
 * TEST CÁC LUỒNG AUTH PHỤ (AUTH-12, AUTH-13, AUTH-15): đăng ký, xác minh email, đặt lại mật khẩu,
 * xoá tài khoản. Cùng một cách làm với login-double-tap.test.tsx: giả `useAuth` và API.
 */

const mockAuth = {
  login: jest.fn(),
  register: jest.fn(),
  verifyEmail: jest.fn(),
  deleteAccount: jest.fn(),
  cancelVerify: jest.fn(),
  logout: jest.fn(),
  pendingEmail: 'ban@vidu.com' as string | null,
  user: null,
};
jest.mock('@/features/auth/auth-context', () => ({ useAuth: () => mockAuth }));
const mockDiscard = jest.fn();
jest.mock('@/features/offline/offline-provider', () => ({
  useOffline: () => ({ discard: mockDiscard }),
}));
const mockResetMutate = jest.fn();
const mockForgot = jest.fn();
const mockResetCode = jest.fn();
jest.mock('@/features/auth/auth-api', () => ({
  useForgotPassword: () => ({
    mutateAsync: mockForgot,
    reset: jest.fn(),
    error: null,
    isPending: false,
  }),
  useResetPasswordWithCode: () => ({
    mutateAsync: mockResetCode,
    reset: jest.fn(),
    error: null,
    isPending: false,
  }),
  useResetPassword: () => ({
    mutateAsync: mockResetMutate,
    reset: jest.fn(),
    error: null,
    isPending: false,
  }),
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
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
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
      .find(
        (n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function',
      )
      .props.onChangeText(value),
  );
const press = async (r: ReactTestRenderer, label: string) =>
  act(async () => {
    r.root
      .find(
        (n) =>
          n.props.accessibilityRole === 'button' &&
          n.props.accessibilityLabel === label &&
          typeof n.props.onPress === 'function',
      )
      .props.onPress();
  });

/** Chữ gạch chân bấm được. */
const isLink = (n: ReactTestInstance) =>
  n.props.accessibilityRole === 'link' && typeof n.props.onPress === 'function';
const links = (r: ReactTestRenderer) =>
  r.root.findAll(isLink).map((n) => n.props.accessibilityLabel as string);
const follow = (r: ReactTestRenderer, label: string) =>
  act(async () => {
    r.root.find((n) => isLink(n) && n.props.accessibilityLabel === label).props.onPress();
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockAuth.pendingEmail = 'ban@vidu.com';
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
      expect.objectContaining({
        displayName: 'Linh',
        email: 'ban@vidu.com',
        password: 'matkhau123',
      }),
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
    mockAuth.register.mockRejectedValue(
      new ApiClientError(409, 'EMAIL_TAKEN', 'Email đã được dùng.'),
    );
    const r = render(<RegisterScreen />);
    fill(r);
    await press(r, 'Tạo tài khoản');
    expect(text(r)).toContain('Email đã được dùng.');
    // Đứng ngoài khung cuộn, sát trên nút: bàn phím mở cũng không bị che.
    expect(
      r.root.findByType(ScrollView).findAll((n) => n.props.children === 'Email đã được dùng.'),
    ).toHaveLength(0);
    const btn = r.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Tạo tài khoản',
    );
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
    await act(async () => undefined);
    expect(mockAuth.verifyEmail).toHaveBeenCalledWith('123456');
  });

  it('mã sai: hiện lỗi từ server', async () => {
    mockAuth.verifyEmail.mockRejectedValue(new ApiClientError(400, 'BAD_CODE', 'Mã không đúng.'));
    const r = render(<VerifyEmailScreen />);
    await act(async () => type(r, 'Mã xác minh', '111111'));
    expect(text(r)).toContain('Mã không đúng.');
  });

  it('gửi lại mã: gọi đúng endpoint với email đang chờ và báo đã gửi', async () => {
    jest.useFakeTimers();
    mockApiFetch.mockResolvedValue(undefined);
    const r = render(<VerifyEmailScreen />);
    // Thư đầu còn đang tới: gửi mã mới lúc này làm mã trong thư đó hỏng.
    expect(text(r)).toContain('Gửi lại sau 30 giây');
    expect(links(r)).not.toContain('Gửi lại mã');
    for (let i = 0; i < 31; i++) act(() => jest.advanceTimersByTime(1000));
    await follow(r, 'Gửi lại mã');
    jest.useRealTimers();
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/auth/verify-email/send', {
      method: 'POST',
      body: { email: 'ban@vidu.com' },
    });
    expect(text(r)).toContain('Đã gửi mã mới');
    expect(text(r)).toContain('Gửi lại sau 30 giây');
  });

  it('gõ đủ 6 số là xác minh luôn, không phải tìm nút', async () => {
    mockAuth.verifyEmail.mockResolvedValue(undefined);
    const r = render(<VerifyEmailScreen />);
    type(r, 'Mã xác minh', '12345');
    expect(mockAuth.verifyEmail).not.toHaveBeenCalled();
    await act(async () => type(r, 'Mã xác minh', '123456'));
    expect(mockAuth.verifyEmail).toHaveBeenCalledTimes(1);
    expect(mockAuth.verifyEmail).toHaveBeenCalledWith('123456');
  });

  it('nhập nhầm email: về thẳng màn đăng ký', async () => {
    jest.useFakeTimers();
    const r = render(<VerifyEmailScreen />);
    await follow(r, 'Dùng email khác');
    act(() => jest.runOnlyPendingTimers());
    jest.useRealTimers();
    expect(mockAuth.cancelVerify).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/register');
  });
});

describe('Đặt lại mật khẩu', () => {
  const TOKEN = 'a'.repeat(43);

  it('thiếu mã trong đường dẫn: không hiện form, gợi ý xin đường dẫn mới', () => {
    const r = render(<ResetPasswordScreen />);
    expect(text(r)).toContain('Đường dẫn không đầy đủ');
    expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Mật khẩu mới')).toHaveLength(0);
  });

  it('mật khẩu dưới 8 ký tự: báo lỗi', async () => {
    mockParams = { token: TOKEN };
    const r = render(<ResetPasswordScreen />);
    type(r, 'Mật khẩu mới', '123');
    await press(r, 'Đặt mật khẩu mới');
    expect(mockResetMutate).not.toHaveBeenCalled();
    expect(text(r)).toContain('Mật khẩu cần ít nhất 8 ký tự.');
  });

  it('khớp và hợp lệ: gọi server với mã + mật khẩu mới, rồi báo thành công', async () => {
    mockParams = { token: TOKEN };
    mockResetMutate.mockResolvedValue(undefined);
    const r = render(<ResetPasswordScreen />);
    type(r, 'Mật khẩu mới', 'matkhau123');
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
    type(r, 'Nhập mật khẩu để xác nhận', 'matkhau123');
    await press(r, 'Xoá tài khoản');
    expect(alert).toHaveBeenCalledTimes(1);
    await confirmDialog('Huỷ');
    expect(mockAuth.deleteAccount).not.toHaveBeenCalled();
  });

  it('xác nhận: gọi deleteAccount với mật khẩu đã nhập', async () => {
    mockAuth.deleteAccount.mockResolvedValue(undefined);
    const r = render(<DeleteAccountScreen />);
    type(r, 'Nhập mật khẩu để xác nhận', 'matkhau123');
    await press(r, 'Xoá tài khoản');
    await confirmDialog('Xoá tài khoản');
    expect(mockAuth.deleteAccount).toHaveBeenCalledWith('matkhau123', mockDiscard);
  });

  it('sai mật khẩu (401): báo "Mật khẩu không đúng."', async () => {
    mockAuth.deleteAccount.mockRejectedValue(new ApiClientError(401, 'UNAUTHORIZED', 'x'));
    const r = render(<DeleteAccountScreen />);
    type(r, 'Nhập mật khẩu để xác nhận', 'sai');
    await press(r, 'Xoá tài khoản');
    await confirmDialog('Xoá tài khoản');
    expect(text(r)).toContain('Mật khẩu không đúng.');
  });
});

it('quên mật khẩu: email đã gõ ở màn đăng nhập được điền sẵn', () => {
  mockParams = { email: 'ban@vidu.com' };
  const r = render(<ForgotPasswordScreen />);
  expect(
    r.root.find(
      (n) => n.props.accessibilityLabel === 'Email' && typeof n.props.onChangeText === 'function',
    ).props.value,
  ).toBe('ban@vidu.com');
});

describe('Quên mật khẩu', () => {
  const step2 = async () => {
    mockParams = { email: 'ban@vidu.com' };
    mockForgot.mockResolvedValue(undefined);
    const r = render(<ForgotPasswordScreen />);
    await press(r, 'Gửi mã đặt lại');
    return r;
  };

  it('đặt xong thì vào app luôn, không bắt gõ lại email và mật khẩu', async () => {
    const r = await step2();
    mockResetCode.mockResolvedValue(undefined);
    mockAuth.login.mockResolvedValue(undefined);
    type(r, 'Mã trong thư', '123456');
    type(r, 'Mật khẩu mới', 'matkhaumoi');
    await press(r, 'Đặt mật khẩu mới');
    expect(mockAuth.login).toHaveBeenCalledWith({
      email: 'ban@vidu.com',
      password: 'matkhaumoi',
    });
  });

  it('đổi được mật khẩu nhưng đăng nhập hụt: mời đăng nhập, điền sẵn email', async () => {
    const r = await step2();
    mockResetCode.mockResolvedValue(undefined);
    mockAuth.login.mockRejectedValue(new Error('mạng'));
    type(r, 'Mã trong thư', '123456');
    type(r, 'Mật khẩu mới', 'matkhaumoi');
    await press(r, 'Đặt mật khẩu mới');
    expect(text(r)).toContain('Đã đặt lại mật khẩu');
    await press(r, 'Đăng nhập');
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/login',
      params: { email: 'ban@vidu.com' },
    });
  });

  it('gửi lại mã ngay tại chỗ, giữ nguyên mật khẩu đang gõ', async () => {
    jest.useFakeTimers();
    const r = await step2();
    type(r, 'Mật khẩu mới', 'matkhaumoi');
    for (let i = 0; i < 31; i++) act(() => jest.advanceTimersByTime(1000));
    await follow(r, 'Gửi lại mã');
    jest.useRealTimers();
    expect(mockForgot).toHaveBeenCalledTimes(2);
    expect(
      r.root.find(
        (n) =>
          n.props.accessibilityLabel === 'Mật khẩu mới' &&
          typeof n.props.onChangeText === 'function',
      ).props.value,
    ).toBe('matkhaumoi');
  });

  it('gõ nhầm email thì quay lại sửa được', async () => {
    const r = await step2();
    await follow(r, 'Sửa email');
    expect(text(r)).toContain('Gửi mã đặt lại');
  });
});

it('mở bàn phím thì nhường chỗ của logo cho ô nhập', () => {
  const on: Record<string, () => void> = {};
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    e: string,
    f: () => void,
  ) => {
    on[e] = f;
    return { remove: () => undefined };
  }) as never);
  const r = render(<RegisterScreen />);
  expect(text(r)).toContain('"LEARN"');
  act(() => (on.keyboardWillShow ?? on.keyboardDidShow)!());
  expect(text(r)).not.toContain('"LEARN"');
  spy.mockRestore();
});

it('sang màn mới khi bàn phím đang mở sẵn: vẫn nhường chỗ của logo', () => {
  const spy = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
  expect(text(render(<RegisterScreen />))).not.toContain('"LEARN"');
  spy.mockRestore();
});

describe('Đăng nhập ↔ Đăng ký', () => {
  it('sang màn kia vẫn giữ email đã gõ', async () => {
    const r = render(<LoginScreen />);
    type(r, 'Email', 'ban@vidu.com ');
    await follow(r, 'Đăng ký');
    expect(mockReplace).toHaveBeenLastCalledWith({
      pathname: '/register',
      params: { email: 'ban@vidu.com' },
    });
    mockParams = { email: 'ban@vidu.com' };
    const s = render(<RegisterScreen />);
    await follow(s, 'Đăng nhập');
    expect(mockReplace).toHaveBeenLastCalledWith({
      pathname: '/login',
      params: { email: 'ban@vidu.com' },
    });
  });

  it('sửa ô sai thì lỗi của ô đó biến mất ngay', async () => {
    const r = render(<LoginScreen />);
    await press(r, 'Đăng nhập');
    expect(text(r)).toContain('Vui lòng nhập email.');
    type(r, 'Email', 'b');
    expect(text(r)).not.toContain('Vui lòng nhập email.');
    expect(text(r)).toContain('Vui lòng nhập mật khẩu.');
  });
});
