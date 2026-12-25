import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAvoidingView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import DeckScreen from '../deck/[deckId]';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: {
    Screen: (p: { options: { headerRight?: () => React.ReactNode } }) =>
      p.options.headerRight?.() ?? null,
  },
  useLocalSearchParams: () => ({ deckId: 'd1' }),
  useFocusEffect: jest.fn(),
}));
const mockCreate = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();
let mockCards = [{ id: 'k1', front: 'apple', back: 'quả táo' }];
const mockReset = jest.fn();
const m = () => ({
  mutate: jest.fn(),
  mutateAsync: jest.fn(),
  reset: mockReset,
  isPending: false,
  error: null,
});
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDeck: () => ({
    isLoading: false,
    data: {
      deck: { id: 'd1', title: 'Từ vựng', courseId: null, cardCount: 1, dueCount: 1, newCount: 0 },
      cards: mockCards,
    },
    refetch: jest.fn(),
  }),
  useDecks: () => ({ data: { decks: [{ id: 'd2', title: 'Bộ khác' }] } }),
  useCreateCard: () => ({ ...m(), mutateAsync: mockCreate }),
  usePatchCard: () => ({ ...m(), mutate: mockPatch }),
  useDeleteCard: () => ({ ...m(), mutate: mockDelete }),
  usePatchDeck: () => m(),
  useDeleteDeck: () => m(),
}));
jest.mock('@/features/flashcards/components/course-chips', () => ({ CourseChips: () => null }));
const mockConfirm = jest.fn(async () => false);
jest.mock('@/lib/dialog', () => ({
  confirmAction: (...a: unknown[]) => mockConfirm(...(a as [])),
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
    r = create(
      <GestureHandlerRootView>
        <DeckScreen />
      </GestureHandlerRootView>,
    );
  });
  return r;
};
const press = async (r: ReactTestRenderer, label: string) =>
  act(async () => {
    r.root
      .findAll(
        (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
      )[0]!
      .props.onPress();
  });
const fields = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.label === label && typeof n.props.onChangeText === 'function');

beforeEach(() => jest.clearAllMocks());

it('mở lại menu thì lỗi của lần trước không còn', async () => {
  const r = render();
  await press(r, 'Thêm');
  expect(mockReset).toHaveBeenCalledTimes(2);
});

it('không mở sẵn form; Thêm thẻ mở bảng', async () => {
  const r = render();
  expect(fields(r, 'Mặt trước')).toHaveLength(0);
  await press(r, 'Thêm thẻ');
  expect(fields(r, 'Mặt trước').length).toBeGreaterThan(0);
});

it('chạm thẻ mở bảng sửa; Xoá hỏi xác nhận', async () => {
  const r = render();
  await press(r, 'Thẻ apple');
  expect(fields(r, 'Mặt trước')[0]!.props.value).toBe('apple');
  await press(r, 'Xoá thẻ apple');
  expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Xoá thẻ này?' }));
});

it('lưu lỗi thì bảng vẫn mở và giữ chữ đã gõ', async () => {
  mockCreate.mockRejectedValueOnce(new Error('x'));
  const r = render();
  await press(r, 'Thêm thẻ');
  act(() => fields(r, 'Mặt trước')[0]!.props.onChangeText('pear'));
  act(() => fields(r, 'Mặt sau')[0]!.props.onChangeText('quả lê'));
  await press(r, 'Lưu thẻ');
  expect(mockCreate).toHaveBeenCalledWith({ front: 'pear', back: 'quả lê' });
  expect(fields(r, 'Mặt trước')[0]!.props.value).toBe('pear');
});

it('bảng thêm thẻ tránh bàn phím', async () => {
  const r = render();
  await press(r, 'Thêm thẻ');
  expect(r.root.findAllByType(KeyboardAvoidingView).length).toBeGreaterThan(0);
});

it('Ôn bộ này và Thêm thẻ ghim dưới đáy', () => {
  const r = render();
  expect(isPinned(r, 'Ôn bộ này')).toBe(true);
  expect(isPinned(r, 'Thêm thẻ')).toBe(true);
});

it('bộ thẻ trống vẫn có nút Thêm thẻ', async () => {
  const saved = mockCards;
  mockCards = [];
  const r = render();
  mockCards = saved;
  await press(r, 'Thêm thẻ');
  expect(fields(r, 'Mặt trước').length).toBeGreaterThan(0);
});

it('thêm nhiều thẻ liền: cho biết thẻ vừa gõ đã lưu', async () => {
  mockCreate.mockResolvedValue({});
  const r = render();
  await press(r, 'Thêm thẻ');
  for (const n of [1, 2]) {
    act(() => fields(r, 'Mặt trước')[0]!.props.onChangeText('pear'));
    act(() => fields(r, 'Mặt sau')[0]!.props.onChangeText('quả lê'));
    await press(r, 'Lưu thẻ');
    expect(r.root.findAll((x) => x.props.children === `Đã thêm ${n} thẻ`).length).toBeGreaterThan(
      0,
    );
  }
  expect(fields(r, 'Mặt trước')[0]!.props.value).toBe('');
});

it('đang đổi tên bộ thẻ mà chạm ra ngoài: hỏi trước, chưa sửa thì đóng luôn', async () => {
  const r = render();
  const sheet = () =>
    r.root.findAll((n) => n.props.title === 'Đổi tên bộ thẻ' && !!n.props.onClose)[0]!;
  await press(r, 'Thêm');
  await press(r, 'Đổi tên');
  act(() => fields(r, 'Tên bộ thẻ')[0]!.props.onChangeText('Từ mới'));
  await act(async () => sheet().props.onClose());
  expect(mockConfirm).toHaveBeenCalledTimes(1);
  expect(fields(r, 'Tên bộ thẻ')[0]!.props.value).toBe('Từ mới');
  act(() => fields(r, 'Tên bộ thẻ')[0]!.props.onChangeText('Từ vựng'));
  await act(async () => sheet().props.onClose());
  expect(mockConfirm).toHaveBeenCalledTimes(1);
  expect(fields(r, 'Tên bộ thẻ')).toHaveLength(0);
});

it('đang sửa thẻ mà chuyển bộ: chữ vừa sửa đi cùng thẻ', async () => {
  const r = render();
  await press(r, 'Thẻ apple');
  act(() => fields(r, 'Mặt sau')[0]!.props.onChangeText('trái táo'));
  await press(r, 'Chuyển bộ');
  await press(r, 'Bộ khác');
  expect(mockPatch.mock.calls[0]![0]).toEqual({
    cardId: 'k1',
    deckId: 'd2',
    front: 'apple',
    back: 'trái táo',
  });
});

it('đang sửa thẻ mà bấm Báo cáo: hỏi trước khi bỏ', async () => {
  const r = render();
  await press(r, 'Thẻ apple');
  act(() => fields(r, 'Mặt sau')[0]!.props.onChangeText('trái táo'));
  await press(r, 'Báo cáo nội dung');
  expect(mockConfirm).toHaveBeenCalledTimes(1);
  expect(fields(r, 'Mặt sau')[0]!.props.value).toBe('trái táo');
});

it('vuốt xoá: thẻ biến mất ngay, Hoàn tác thì hiện lại, hết giờ mới gửi', async () => {
  jest.useFakeTimers();
  try {
    const r = render();
    const rows = () =>
      r.root.findAll(
        (n) =>
          n.props.accessibilityLabel === 'Thẻ apple' &&
          typeof n.props.onAccessibilityAction === 'function',
      );
    const remove = () => act(async () => rows()[0]!.props.onAccessibilityAction());
    await remove();
    expect(rows()).toHaveLength(0);
    await press(r, 'Hoàn tác');
    expect(rows().length).toBeGreaterThan(0);
    expect(mockDelete).not.toHaveBeenCalled();
    await remove();
    await act(async () => jest.advanceTimersByTime(5_000));
    expect(mockDelete.mock.calls).toEqual([['k1']]);
  } finally {
    jest.useRealTimers();
  }
});
