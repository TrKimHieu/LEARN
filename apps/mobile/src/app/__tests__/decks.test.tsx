import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import DecksScreen from '../(tabs)/decks';

const mockPush = jest.fn();
let mockDecks: unknown[] = [];
let mockDraftCount = 0;
let mockJob: string | null = null;
const mockRefetchDrafts = jest.fn();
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
  useActiveFlashcardJob: () => (mockJob ? 'j1' : null),
  useFlashcardJob: () => ({ data: mockJob ? { status: mockJob } : undefined }),
  useDrafts: () => ({
    refetch: mockRefetchDrafts,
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
  mockJob = null;
});

it('đang tạo thẻ hoặc tạo hỏng: có dòng cho biết, bấm vào xem', () => {
  mockJob = 'RUNNING';
  press(render(), 'Đang tạo thẻ');
  mockJob = 'FAILED';
  press(render(), 'Chưa tạo được thẻ');
  expect(mockPush).toHaveBeenCalledTimes(2);
});

it('kéo làm mới thì tải lại cả thẻ chờ duyệt', () => {
  const r = render();
  act(
    () => void r.root.findAll((n) => typeof n.props.onRefresh === 'function')[0]!.props.onRefresh(),
  );
  expect(mockRefetchDrafts).toHaveBeenCalled();
});

it('mở tab không có form tạo bộ thẻ', () => {
  const r = render();
  expect(r.root.findAll((n) => n.props.label === 'Tên bộ thẻ')).toHaveLength(0);
});

it('Bộ thẻ mới và Tạo thẻ bằng AI ghim dưới đáy, bấm một lần là tới', () => {
  const r = render();
  expect(isPinned(r, 'Bộ thẻ mới')).toBe(true);
  expect(isPinned(r, 'Tạo thẻ bằng AI')).toBe(true);
  press(r, 'Tạo thẻ bằng AI');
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

it('chưa có bộ thẻ: vẫn đủ hai nút ở đáy, không lặp lại giữa màn', () => {
  mockDecks = [];
  const r = render();
  expect(isPinned(r, 'Tạo thẻ bằng AI')).toBe(true);
  expect(isPinned(r, 'Bộ thẻ mới')).toBe(true);
});
