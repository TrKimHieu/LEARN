import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ApiClientError } from '@/lib/api-client';
import { SwipeCard } from '../components/swipe-card';
import { CardReviewSession } from '../components/card-review-session';

/**
 * TEST MÀN ÔN THẺ (LRN-06)
 *
 * Kiểm tra màn hình ghép logic phiên ôn (review-session.ts, đã có test riêng) với nút bấm và mạng:
 * chấm thẻ → sang thẻ kế → xong lượt; lỗi mạng thì GIỮ thẻ và gửi lại đúng key cũ.
 */

const mockMutate = jest.fn();
let mockPending = false;
jest.mock('../flashcards-api', () => ({
  useCheckCardAnswer: () => ({ mutateAsync: jest.fn() }),
  useSubmitCardReview: () => ({
    mutateAsync: (...a: unknown[]) => mockMutate(...a),
    isPending: mockPending,
  }),
}));
const mockMarkDone = jest.fn();
jest.mock('@/lib/today-store', () => ({ markTodayDone: (...a: unknown[]) => mockMarkDone(...a) }));
jest.mock('@/features/offline/offline-provider', () => ({ useOffline: () => ({ kv: 'KV' }) }));
jest.mock('@/lib/speech', () => ({
  useSpeak: () => ({ speaking: false, stop: jest.fn(), toggle: jest.fn() }),
}));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { navigate: jest.fn() },
}));
let mockKey = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `key-${++mockKey}` }));
jest.mock('../use-hands-free', () => ({ useHandsFree: () => ({ available: false, on: false }) }));
jest.mock('../components/spoken-answer', () => ({ SpokenAnswer: () => null }));
let mockFlip: (revealed: boolean) => void;
jest.mock('@/components/ui/flip-card', () => ({
  FlipCard: (p: { onFlip: (revealed: boolean) => void }) => {
    mockFlip = p.onFlip;
    return null;
  },
}));
const flip = () => act(() => mockFlip(true));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const CARDS = [
  { id: 'c1', front: 'Thủ đô Pháp?', back: 'Paris' },
  { id: 'c2', front: 'Thủ đô Đức?', back: 'Berlin' },
];
const data = (cards = CARDS) => ({ cards, dueCount: cards.length, nextDueAt: null }) as never;

const render = (d = data()) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<GestureHandlerRootView><CardReviewSession data={d} /></GestureHandlerRootView>);
  });
  return r;
};
const text = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
const button = (r: ReactTestRenderer, label: string) =>
  r.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === label &&
      typeof n.props.onPress === 'function',
  );
const press = async (r: ReactTestRenderer, label: string) =>
  act(async () => {
    button(r, label).props.onPress();
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockPending = false;
  mockKey = 0;
});

it('bộ rỗng: hiện "Chưa có thẻ đến hạn", không có nút chấm', () => {
  const r = render(data([]));
  expect(text(r)).toContain('Chưa có thẻ đến hạn');
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Thuộc')).toHaveLength(0);
});

it('chấm Thuộc từng thẻ: gửi đúng dữ liệu, sang thẻ kế, hết thẻ thì báo xong', async () => {
  mockMutate.mockResolvedValue({});
  const r = render();
  expect(text(r)).toContain('1/2');
  // Chưa lật thì chưa có nút chấm: không chấm nhầm khi chưa xem đáp án.
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Thuộc')).toHaveLength(0);
  flip();

  await press(r, 'Thuộc');
  expect(mockMutate).toHaveBeenLastCalledWith(
    expect.objectContaining({ cardId: 'c1', grade: 'GOOD', key: 'key-1' }),
  );
  expect(text(r)).toContain('2/2');

  flip();
  await press(r, 'Chưa thuộc');
  expect(mockMutate).toHaveBeenLastCalledWith(
    expect.objectContaining({ cardId: 'c2', grade: 'AGAIN', key: 'key-2' }),
  );
  expect(text(r)).toContain('Xong lượt ôn');
  expect(text(r)).toContain('Bạn đã ôn 2 thẻ.');
  expect(mockMarkDone).toHaveBeenCalledWith('KV', 'review'); // ghi nhận "hôm nay đã ôn"
});

it('lỗi gửi: giữ nguyên thẻ, hiện lỗi, khoá mức còn lại, gửi lại dùng ĐÚNG key và giờ cũ', async () => {
  mockMutate.mockRejectedValueOnce(new Error('Mất kết nối')).mockResolvedValue({});
  const r = render();

  flip();
  await press(r, 'Thuộc');
  expect(text(r)).toContain('Mất kết nối');
  expect(text(r)).toContain('1/2'); // vẫn ở thẻ đầu
  expect(button(r, 'Chưa thuộc').props.disabled).toBe(true); // chỉ cho gửi lại đúng mức

  await press(r, 'Thuộc'); // thử lại
  const [first, retry] = mockMutate.mock.calls.map((c) => c[0]);
  expect(retry.key).toBe(first.key);
  expect(retry.reviewedAt).toBe(first.reviewedAt);
  expect(text(r)).toContain('2/2'); // đã qua thẻ kế
  expect(text(r)).not.toContain('Mất kết nối');
});

it('đang gửi: cả hai nút bị khoá (chống bấm đúp)', () => {
  mockPending = true;
  const r = render();
  flip();
  expect(button(r, 'Thuộc').props.disabled).toBe(true);
  expect(button(r, 'Chưa thuộc').props.disabled).toBe(true);
});

it('nút đọc to nằm trên thẻ, không ở góc trên màn', () => {
  const r = render();
  const card = r.root.findByType(SwipeCard);
  expect(card.findAll((n) => n.props.label === 'Đọc to mặt trước').length).toBeGreaterThan(0);
});

it('thẻ đã bị xoá ở nơi khác: bỏ qua, sang thẻ kế và không tính là đã ôn', async () => {
  mockMutate
    .mockRejectedValueOnce(new ApiClientError(404, 'NOT_FOUND', 'Không tìm thấy thẻ.'))
    .mockResolvedValue({});
  const r = render();
  flip();
  await press(r, 'Thuộc');
  expect(text(r)).toContain('2/2');
  expect(text(r)).not.toContain('Không tìm thấy thẻ.');
  flip();
  await press(r, 'Thuộc');
  expect(text(r)).toContain('Bạn đã ôn 1 thẻ.');
});
