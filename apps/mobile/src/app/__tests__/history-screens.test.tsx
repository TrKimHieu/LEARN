import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import ProgressScreen from '../(tabs)/progress';
import HistoryScreen from '../history';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
const mockItems = Array.from({ length: 12 }, (_, i) => ({
  id: `h${i}`,
  courseId: 'c1',
  lessonId: 'l1',
  lessonTitle: `Lượt ${i}`,
  courseTitle: 'Sinh',
  exerciseTitle: null,
  score: 1,
  maxScore: 2,
  passed: false,
  createdAt: '2026-12-01T00:00:00Z',
}));
const mockNext = jest.fn();
jest.mock('@/features/learning/learning-api', () => ({
  useProgressCourses: () => ({ data: { courses: [] }, refetch: jest.fn() }),
  useProgressHistoryPages: () => ({
    data: { pages: [{ items: mockItems }] },
    hasNextPage: true,
    fetchNextPage: mockNext,
    refetch: jest.fn(),
  }),
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/features/game/components/quests-card', () => ({ QuestsCard: () => null }));
jest.mock('@/features/study/study-api', () => ({ useStudyStats: () => ({ data: undefined }) }));
jest.mock('@/features/me/me-card', () => ({ StreakGoal: () => null }));
jest.mock('@/features/learning/components/weekly-activity-card', () => ({
  WeeklyActivityCard: () => null,
}));
jest.mock('@/components/course-cover', () => ({ CourseCover: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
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
const shows = (r: ReactTestRenderer, text: string) =>
  r.root.findAll((n) => n.props.children === text).length > 0;
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root.findAll((n) => n.props.label === label && !!n.props.onPress)[0]!.props.onPress(),
  );

it('Tiến độ chỉ hiện 5 lượt đầu và mở màn lịch sử', () => {
  const r = render(<ProgressScreen />);
  expect(shows(r, 'Lượt 4')).toBe(true);
  expect(shows(r, 'Lượt 5')).toBe(false);
  press(r, 'Xem tất cả');
  expect(mockPush).toHaveBeenCalledWith('/history');
});

it('màn lịch sử hiện đủ và tải thêm được', () => {
  const r = render(<HistoryScreen />);
  expect(shows(r, 'Lượt 11')).toBe(true);
  press(r, 'Xem thêm');
  expect(mockNext).toHaveBeenCalled();
});

it('tên bài được 2 dòng và ngày đứng đầu dòng phụ, nên không bị cắt mất', () => {
  const r = render(<ProgressScreen />);
  const title = r.root.findAll(
    (n) => n.props.children === 'Lượt 0' && n.props.numberOfLines !== undefined,
  )[0]!;
  expect(title.props.numberOfLines).toBe(2);
  const meta = r.root.findAll(
    (n) => Array.isArray(n.props.children) && n.props.children.includes('Sinh'),
  )[0]!;
  expect(meta.props.children.flat().join('')).toMatch(/\d.* · Sinh$/);
});
