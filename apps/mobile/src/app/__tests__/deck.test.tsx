import { KeyboardAvoidingView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import DeckScreen from '../deck/[deckId]';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: {
    Screen: (p: { options: { headerRight?: () => React.ReactNode } }) =>
      p.options.headerRight?.() ?? null,
  },
  useLocalSearchParams: () => ({ deckId: 'd1' }),
}));
const mockCreate = jest.fn();
let mockCards = [{ id: 'k1', front: 'apple', back: 'quả táo' }];
const m = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false, error: null });
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDeck: () => ({
    isLoading: false,
    data: {
      deck: { id: 'd1', title: 'Từ vựng', courseId: null, cardCount: 1, dueCount: 1, newCount: 0 },
      cards: mockCards,
    },
    refetch: jest.fn(),
  }),
  useDecks: () => ({ data: { decks: [] } }),
  useCreateCard: () => ({ ...m(), mutateAsync: mockCreate }),
  usePatchCard: () => m(),
  useDeleteCard: () => m(),
  usePatchDeck: () => m(),
  useDeleteDeck: () => m(),
}));
jest.mock('@/features/flashcards/components/course-chips', () => ({ CourseChips: () => null }));
const mockConfirm = jest.fn(async () => false);
jest.mock('@/lib/dialog', () => ({ confirmAction: (...a: unknown[]) => mockConfirm(...(a as [])) }));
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
    r = create(<DeckScreen />);
  });
  return r;
};
const press = async (r: ReactTestRenderer, label: string) =>
  act(async () => {
    r.root
      .findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0]!
      .props.onPress();
  });
const fields = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.label === label && typeof n.props.onChangeText === 'function');

beforeEach(() => jest.clearAllMocks());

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
  expect(mockConfirm).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Xoá thẻ này?' }),
  );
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

it('bộ thẻ trống có nút Thêm thẻ ngay giữa màn', async () => {
  const saved = mockCards;
  mockCards = [];
  const r = render();
  mockCards = saved;
  const buttons = r.root.findAll((n) => n.props.label === 'Thêm thẻ' && n.props.icon === 'plus');
  act(() => buttons[buttons.length - 1]!.props.onPress());
  expect(fields(r, 'Mặt trước').length).toBeGreaterThan(0);
});
