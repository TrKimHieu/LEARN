import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import { Screen } from '@/components/ui';
import PracticeTab from '../(tabs)/practice';

const mockPush = jest.fn();
const mockQueueRefetch = jest.fn();
let mockCounts = { mistakes: 6, due: 3, cards: 2 };
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/features/home/use-today-plan', () => ({
  useTodayPlan: () => ({ questionsDue: mockCounts.due, overview: { refetch: jest.fn() } }),
}));
jest.mock('@/features/reviews/mistakes-api', () => ({
  useMistakes: () => ({
    data: { items: Array.from({ length: mockCounts.mistakes }, (_, i) => ({ id: i })) },
    refetch: jest.fn(),
  }),
}));
jest.mock('@/features/reviews/reviews-api', () => ({
  useReviewQueue: () => ({ data: { dueCount: mockCounts.due }, refetch: mockQueueRefetch }),
}));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDueCardCount: () => ({ data: mockCounts.cards, refetch: jest.fn() }),
}));
jest.mock('@/features/courses/courses-api', () => ({
  useCourses: () => ({ data: { courses: [] } }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: null }),
  useCoursePath: () => ({ data: undefined, refetch: jest.fn() }),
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

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<PracticeTab />);
  });
  return r;
};
const text = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string)
    .join('|');
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

beforeEach(() => mockPush.mockClear());

it('thẻ lớn gộp số mục; Ôn ngay chạy lỗi sai trước, mang phần còn lại', () => {
  mockCounts = { mistakes: 6, due: 3, cards: 2 };
  const r = render();
  expect(text(r)).toContain('Hôm nay cần ôn 9 mục');
  expect(text(r)).not.toContain('6 lỗi sai · 3 câu đến hạn · 2 thẻ');
  expect(text(r)).toContain('Câu hỏi đến hạn');
  press(r, 'Ôn ngay');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/mistakes', params: { then: 'due' } });
});

it('không có lỗi sai: bắt đầu từ câu đến hạn', () => {
  mockCounts = { mistakes: 0, due: 3, cards: 0 };
  press(render(), 'Ôn ngay');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/review', params: {} });
});

it('không còn gì cần ôn: báo xong, nút Học bài tiếp về tab Học', () => {
  mockCounts = { mistakes: 0, due: 0, cards: 0 };
  const r = render();
  expect(text(r)).toContain('Hôm nay bạn ôn xong rồi');
  press(r, 'Học bài tiếp');
  expect(mockPush).toHaveBeenCalledWith('/');
});

it('Chọn riêng chỉ hiện phần đang có việc', () => {
  mockCounts = { mistakes: 0, due: 3, cards: 0 };
  const t = text(render());
  expect(t).toContain('Câu hỏi đến hạn');
  expect(t).not.toContain('Lỗi sai');
  expect(t).not.toContain('Ôn bộ thẻ');
});

it('ôn xong hết: không còn mục Chọn riêng', () => {
  mockCounts = { mistakes: 0, due: 0, cards: 0 };
  expect(text(render())).not.toContain('Chọn riêng');
});

it('Ôn ngay ghim dưới đáy, trong tầm ngón cái', () => {
  mockCounts = { mistakes: 6, due: 3, cards: 2 };
  expect(isPinned(render(), 'Ôn ngay')).toBe(true);
});

it('kéo để làm mới: đọc lại cả câu đến hạn', async () => {
  const r = render();
  await act(async () => r.root.findByType(Screen).props.onRefresh());
  expect(mockQueueRefetch).toHaveBeenCalledTimes(1);
});
