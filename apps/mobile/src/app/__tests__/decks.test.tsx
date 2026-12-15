import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import DecksScreen from '../(tabs)/decks';

const mockPush = jest.fn();
let mockDecks: unknown[] = [];
let mockDraftCount = 0;
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDecks: () => ({
    isLoading: false,
    error: null,
    data: { decks: mockDecks },
    refetch: jest.fn(),
  }),
  useDueCardCount: () => ({ data: 0, refetch: jest.fn() }),
  useCreateDeck: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDrafts: () => ({
    data: { drafts: Array.from({ length: mockDraftCount }, (_, i) => ({ id: i })) },
  }),
}));
jest.mock('@/features/flashcards/components/course-chips', () => ({ CourseChips: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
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
    r = create(<DecksScreen />);
  });
  return r;
};
const labels = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.onPress)
    .map((n) => n.props.accessibilityLabel as string);
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
const deck = {
  id: 'd1',
  title: 'Thuật ngữ',
  cardCount: 3,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  dueCount: 0,
};

beforeEach(() => {
  mockPush.mockClear();
  mockDecks = [deck];
  mockDraftCount = 0;
});

it('mở tab không có form tạo bộ thẻ', () => {
  const r = render();
  expect(r.root.findAll((n) => n.props.label === 'Tên bộ thẻ')).toHaveLength(0);
});

it('nút Thêm mở menu: Bộ thẻ mới, Sinh thẻ bằng AI', () => {
  const r = render();
  press(r, 'Thêm');
  expect(labels(r)).toEqual(expect.arrayContaining(['Bộ thẻ mới', 'Sinh thẻ bằng AI']));
  press(r, 'Sinh thẻ bằng AI');
  expect(mockPush).toHaveBeenCalledWith('/flashcards-generate');
});

it('có thẻ nháp: dòng nhắc mở màn duyệt', () => {
  mockDraftCount = 18;
  const r = render();
  press(r, '18 thẻ AI đang chờ duyệt');
  expect(mockPush).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: '/flashcards-drafts' }),
  );
});

it('chưa có bộ thẻ: màn trống có Sinh thẻ bằng AI và Tự tạo bộ thẻ', () => {
  mockDecks = [];
  const l = labels(render());
  expect(l).toEqual(expect.arrayContaining(['Sinh thẻ bằng AI', 'Tự tạo bộ thẻ']));
});
