import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import HistoryScreen from '../history';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
const mockItems = Array.from({ length: 12 }, (_, i) => ({
  id: `h${i}`,
  courseId: 'c1',
  lessonId: 'l1',
  lessonTitle: `Lượt ${i}`,
  courseTitle: 'Tạo',
  exerciseTitle: null,
  score: 1,
  maxScore: 2,
  passed: false,
  createdAt: '2026-12-01T00:00:00Z',
}));
const mockNext = jest.fn();
jest.mock('@/features/learning/learning-api', () => ({
  useProgressHistoryPages: () => ({
    data: { pages: [{ items: mockItems }] },
    hasNextPage: true,
    fetchNextPage: mockNext,
    refetch: jest.fn(),
  }),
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

it('màn lịch sử hiện đủ và tải thêm được', () => {
  const r = render(<HistoryScreen />);
  expect(shows(r, 'Lượt 11')).toBe(true);
  press(r, 'Xem thêm');
  expect(mockNext).toHaveBeenCalled();
});

it('tên bài được 2 dòng và tên khoá đứng cuối dòng phụ, nên không bị cắt mất', () => {
  const r = render(<HistoryScreen />);
  const title = r.root.findAll(
    (n) => n.props.children === 'Lượt 0' && n.props.numberOfLines !== undefined,
  )[0]!;
  expect(title.props.numberOfLines).toBe(2);
  const meta = r.root.findAll(
    (n) => typeof n.props.children === 'string' && n.props.children.endsWith(' · Tạo'),
  )[0]!;
  expect(meta.props.children).toMatch(/\d.* · Tạo$/);
});
