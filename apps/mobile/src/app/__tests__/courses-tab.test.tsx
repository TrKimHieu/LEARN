import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import CoursesScreen from '../(tabs)/courses';

const mockPush = jest.fn();
let mockCourses: unknown[] = [];
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/features/courses/courses-api', () => ({
  useCourses: () => ({
    isLoading: false,
    isError: false,
    error: null,
    data: { courses: mockCourses },
    refetch: jest.fn(),
  }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: 'c1' } }),
}));
let mockDownloads: unknown[] = [];
jest.mock('@/features/offline/downloads-api', () => ({
  useDownloads: () => ({ data: mockDownloads }),
}));
jest.mock('@/components/course-cover', () => ({ CourseCover: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const course = (id: string, title: string, access = 'OWNER') => ({
  id,
  title,
  description: null,
  language: 'vi',
  status: 'ACTIVE',
  progress: { completed: 1, total: 4 },
  documentCount: 2,
  lessonCount: 4,
  updatedAt: '2026-12-01T00:00:00Z',
  access,
  ownerName: null,
});
const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<CoursesScreen />);
  });
  return r;
};
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

beforeEach(() => {
  mockPush.mockClear();
  mockCourses = [
    course('c1', 'Mạng máy tính'),
    { ...course('c2', 'Sinh học', 'VIEWER'), ownerName: 'Lan' },
  ];
});

it('Tạo khoá mới mở màn tạo khoá từ tài liệu', () => {
  press(render(), 'Tạo khoá mới');
  expect(mockPush).toHaveBeenCalledWith('/course/new');
});

it('chạm khoá mở Quản lý khoá; khoá đang học có nhãn', () => {
  const r = render();
  expect(texts(r)).toContain('Đang học');
  press(r, 'Mạng máy tính, 1/4 bài, 2 tài liệu. Quản lý');
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/course/[courseId]',
    params: { courseId: 'c1' },
  });
});

it('khoá đang học đứng đầu; khoá chưa có bài thì nói rõ, không ghi 0/0', () => {
  mockCourses = [
    { ...course('c2', 'Sinh học'), progress: { completed: 0, total: 0 }, updatedAt: '2026-12-09' },
    course('c1', 'Mạng máy tính'),
  ];
  const all = texts(render());
  expect(all.indexOf('Mạng máy tính')).toBeLessThan(all.indexOf('Sinh học'));
  expect(all).toContain('Chưa có bài học · 2 tài liệu');
});

it('thẻ khoá không còn nút Thêm tài liệu (đã nằm trong chi tiết khoá)', () => {
  const r = render();
  expect(
    r.root.findAll((n) => String(n.props.accessibilityLabel ?? '').startsWith('Thêm tài liệu vào')),
  ).toHaveLength(0);
});

it('chưa có khoá: màn trống có nút tạo khoá', () => {
  mockCourses = [];
  const r = render();
  expect(texts(r)).toContain('Chưa có khoá học nào');
});

it('khoá đã tải về máy có nhãn', () => {
  expect(texts(render())).not.toContain('Đã tải');
  mockDownloads = [{ courseId: 'c2' }];
  expect(texts(render())).toContain('Đã tải');
});

it('Tạo khoá mới và Nhận chia sẻ ghim dưới đáy, cả khi chưa có khoá', () => {
  for (const list of [mockCourses, []]) {
    mockCourses = list;
    const r = render();
    expect(isPinned(r, 'Tạo khoá mới')).toBe(true);
    expect(isPinned(r, 'Nhận chia sẻ')).toBe(true);
  }
});

it('khoá được chia sẻ ghi tên chủ khoá, không ghi số tài liệu không xem được', () => {
  const shown = texts(render());
  expect(shown).toContain('1/4 bài · Của Lan');
  expect(shown).toContain('1/4 bài · 2 tài liệu');
});
