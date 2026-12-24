import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import * as Clipboard from 'expo-clipboard';
import CreditsScreen from '../credits/index';
import CreditOrderScreen from '../credits/[orderId]';
import { isPinned } from '@/test/pinned';

const TRANSFER = {
  bankName: 'MBBank',
  accountNumber: '0123',
  accountName: 'LEARN',
  content: 'LEARNABCD2345',
  qrUrl: 'https://qr.test/img',
};
const ORDER = {
  id: 'o1',
  code: 'LEARNABCD2345',
  packageCode: 'P50',
  credits: 55_000,
  amountVnd: 50_000,
  status: 'PENDING',
  expiresAt: new Date(Date.now() + 5 * 3_600_000).toISOString(),
  paidAt: null,
  createdAt: new Date().toISOString(),
  mode: 'live',
  transfer: TRANSFER as typeof TRANSFER | null,
};
let mockOrder: typeof ORDER;
const mockCreate = jest.fn();
const mockPay = jest.fn();
const mockSave = jest.fn();
jest.mock('@/features/credits/save-qr', () => ({ saveQr: (...a: unknown[]) => mockSave(...a) }));
jest.mock('@/features/credits/credits-api', () => ({
  refreshCredits: jest.fn(),
  useCreditOrder: () => ({ data: mockOrder, isLoading: false, refetch: jest.fn() }),
  usePayDemoOrder: () => ({ mutate: mockPay, isPending: false, isError: false }),
  useCredits: () => ({
    data: {
      balance: 85_000,
      costs: { COURSE: 5000, UNIT: 3000, FLASHCARDS: 2000 },
      packages: [
        { code: 'P20', credits: 20_000, amountVnd: 20_000 },
        { code: 'P50', credits: 55_000, amountVnd: 50_000 },
      ],
      topUpEnabled: true,
      mode: 'live',
    },
  }),
  useCreditOrders: () => ({ data: { orders: [mockOrder] }, refetch: jest.fn() }),
  useCreditTransactions: () => ({
    data: { pages: [{ items: [], nextCursor: null }] },
    refetch: jest.fn(),
  }),
  useCreateCreditOrder: () => ({ mutateAsync: mockCreate, isPending: false }),
}));
const mockFeedback = jest.fn();
jest.mock('@/lib/feedback', () => ({ playFeedback: (k: string) => mockFeedback(k) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismiss: jest.fn(),
  canGoBack: () => true,
};
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ orderId: 'o1' }),
}));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => '1'),
  setItem: jest.fn(async () => undefined),
}));
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

let r: ReactTestRenderer;
const render = async (el: React.ReactElement) => {
  await act(async () => {
    r = create(el);
  });
};
const text = () =>
  r.root
    .findAll((n) => typeof n.type === 'string')
    .flatMap((n) => n.children.filter((c) => typeof c === 'string'))
    .join('\n');
const press = (label: string) =>
  act(async () => {
    r.root
      .findAll(
        (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
      )[0]!
      .props.onPress();
  });
beforeEach(() => {
  jest.clearAllMocks();
  mockOrder = { ...ORDER };
});
afterEach(() => act(() => r.unmount()));

describe('Đơn nạp', () => {
  it('chép từng thông tin chuyển khoản, số tiền chép dạng số để dán được', async () => {
    await render(<CreditOrderScreen />);
    await press('Sao chép số tài khoản');
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('0123');
    await press('Sao chép số tiền');
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('50000');
    await press('Sao chép nội dung');
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('LEARNABCD2345');
    expect(text()).toContain('Đã chép');
  });

  it('nút lưu mã QR ghim dưới đáy; lưu lỗi thì báo', async () => {
    await render(<CreditOrderScreen />);
    expect(isPinned(r, 'Lưu hoặc gửi mã QR')).toBe(true);
    mockSave.mockRejectedValue(new Error('mạng'));
    await press('Lưu hoặc gửi mã QR');
    expect(mockSave).toHaveBeenCalledWith(TRANSFER.qrUrl, ORDER.code);
    expect(text()).toContain('Chưa lấy được mã QR');
  });

  it('cho biết đơn còn hạn bao lâu', async () => {
    await render(<CreditOrderScreen />);
    expect(text()).toContain('hết hạn sau 5 giờ');
  });

  it('tiền về: hiện số dư mới, bấm Xong là về chỗ đang làm dở', async () => {
    mockOrder = { ...ORDER, status: 'PAID', transfer: null };
    await render(<CreditOrderScreen />);
    expect(text()).toContain('Đã nạp 55.000 credit');
    expect(text()).toContain('Số dư: 85.000 credit');
    await press('Xong');
    expect(mockRouter.dismiss).toHaveBeenCalledWith(2);
  });

  it('hết hạn: trấn an người đã chuyển tiền', async () => {
    mockOrder = { ...ORDER, status: 'EXPIRED', transfer: null };
    await render(<CreditOrderScreen />);
    expect(text()).toContain(
      'Đã chuyển đúng số tiền và nội dung thì credit vẫn được cộng khi tiền về.',
    );
  });

  it('hết hạn: vẫn chép được mã đơn để đối chiếu', async () => {
    mockOrder = { ...ORDER, status: 'EXPIRED', transfer: null };
    await render(<CreditOrderScreen />);
    await press('Sao chép mã đơn');
    expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith('LEARNABCD2345');
  });

  it('hết hạn ở chế độ thử nghiệm: không nói chuyện chuyển tiền', async () => {
    mockOrder = { ...ORDER, status: 'EXPIRED', transfer: null, mode: 'demo' };
    await render(<CreditOrderScreen />);
    expect(text()).not.toContain('Đã chuyển');
  });
});

it('tiền về lúc đang chờ thì rung báo; mở lại đơn cũ đã nạp thì không', async () => {
  await render(<CreditOrderScreen />);
  mockOrder = { ...ORDER, status: 'PAID', transfer: null };
  await act(async () => r.update(<CreditOrderScreen />));
  expect(mockFeedback).toHaveBeenCalledTimes(1);
  act(() => r.unmount());
  await render(<CreditOrderScreen />);
  expect(mockFeedback).toHaveBeenCalledTimes(1);
});

describe('Màn Credit', () => {
  it('gói có khuyến mãi ghi rõ phần tặng, gói thường thì không', async () => {
    await render(<CreditsScreen />);
    expect(text()).toContain('Tặng 5.000');
    expect(text().match(/Tặng /g)).toHaveLength(1);
  });

  const expired = (daysAgo: number) => ({
    ...ORDER,
    status: 'EXPIRED',
    expiresAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  });

  it('đơn vừa hết hạn vẫn tìm lại được', async () => {
    mockOrder = expired(2);
    await render(<CreditsScreen />);
    expect(text()).toContain('Hết hạn 2 ngày trước');
  });

  it('đơn hết hạn đã lâu thì không hiện nữa', async () => {
    mockOrder = expired(8);
    await render(<CreditsScreen />);
    expect(text()).not.toContain('Hết hạn');
  });

  it('bấm cả hàng gói là tạo đơn', async () => {
    mockCreate.mockResolvedValue({ id: 'o2' });
    await render(<CreditsScreen />);
    await press('Nạp 55.000 credit, giá 50.000đ');
    expect(mockCreate).toHaveBeenCalledWith('P50');
    expect(mockRouter.push).toHaveBeenCalled();
  });

  it('tạo đơn lỗi thì báo ngay dưới gói vừa bấm', async () => {
    mockCreate.mockRejectedValue(new Error('Mất kết nối'));
    await render(<CreditsScreen />);
    await press('Nạp 55.000 credit, giá 50.000đ');
    const shown = text();
    expect(shown.indexOf('Mất kết nối')).toBeGreaterThan(shown.indexOf('Tặng 5.000'));
  });
});
