import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import CourseDetailScreen from '../course/[courseId]/index';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockPatch = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
    back: jest.fn(),
  },
  Stack: {
    Screen: (p: { options: { headerRight?: () => React.ReactNode } }) =>
      p.options.headerRight?.() ?? null,
  },
  useLocalSearchParams: () => ({ courseId: 'c1' }),
}));
let mockLessons: unknown[] = [];
let mockRole = { canEdit: true, isViewer: false, hidden: false };
const course = { id: 'c1', title: 'Sinh học', access: 'OWNER', hidden: false, ownerName: null };
const q = (data: unknown) => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});
const m = () => ({ mutate: jest.fn(), isPending: false, error: null });
jest.mock('@/features/courses/courses-api', () => ({
  useCourse: () => q(course),
  useCourseDocuments: () => q({ documents: [{ id: 'd1', status: 'EXTRACTED' }] }),
  useDeleteCourse: () => m(),
}));
const mockRemoveDownload = jest.fn();
let mockDownloads: unknown[] = [];
jest.mock('@/features/offline/downloads-api', () => ({
  useDownloads: () => ({ data: mockDownloads }),
  useRemoveDownload: () => ({ mutate: (...a: unknown[]) => mockRemoveDownload(...a) }),
}));
jest.mock('@/features/offline/course-download-button', () => ({ CourseDownloadButton: () => null }));
jest.mock('@/features/sharing/sharing-api', () => ({
  useCourseMembers: () => q({ members: [] }),
  useHideCourse: () => m(),
  useUnhideCourse: () => m(),
  useLeaveCourse: () => m(),
}));
jest.mock('@/features/sharing/course-permissions', () => ({
  courseRole: () => mockRole,
}));
jest.mock('@/features/learning/learning-api', () => ({ useLessons: () => q({ lessons: mockLessons }) }));
jest.mock('@/features/learning/path/path-api', () => ({
  usePatchPrefs: () => ({ mutate: (...a: unknown[]) => mockPatch(...a) }),
}));
jest.mock('@/features/courses/components/course-header', () => ({ CourseHeader: () => null }));
const mockDocList = jest.fn((_: unknown) => null);
jest.mock('@/features/documents/components/document-list', () => ({
  DocumentList: (p: unknown) => mockDocList(p),
}));
const mockLessonList = jest.fn((_: { sorting?: boolean }) => null);
jest.mock('@/features/learning/components/course-lessons', () => ({
  CourseLessons: (p: { sorting?: boolean }) => mockLessonList(p),
}));
let mockStart: ((id: string) => void) | null = null;
jest.mock('@/features/ai/components/generate-lessons-card', () => ({
  GenerateLessonsCard: (p: { onStarted: (id: string) => void }) => {
    mockStart = p.onStarted;
    return null;
  },
}));
const mockJob = jest.fn((_: { jobId: string }) => null);
jest.mock('@/features/ai/components/ai-job-progress', () => ({
  AiJobProgress: (p: { jobId: string }) => mockJob(p),
}));
const mockLook = jest.fn((_: { open: boolean }) => null);
jest.mock('@/features/courses/components/course-look-sheet', () => ({
  CourseLookSheet: (p: { open: boolean }) => mockLook(p),
}));
jest.mock('@/features/sharing/share-panel', () => ({ SharePanel: () => null }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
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
    r = create(<CourseDetailScreen />);
  });
  return r;
};
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

const tab = (r: ReactTestRenderer, name: string) =>
  act(() =>
    r.root
      .find(
        (n) =>
          n.props.role === 'radio' &&
          typeof n.props.onPress === 'function' &&
          n.findAll((c) => c.props.children === name).length > 0,
      )
      .props.onPress(),
  );
const lastSorting = () => mockLessonList.mock.calls.at(-1)![0].sorting;

beforeEach(() => {
  jest.clearAllMocks();
  mockLessons = [];
  mockRole = { canEdit: true, isViewer: false, hidden: false };
  mockStart = null;
  mockDownloads = [];
});

it('mặc định Bài học; chưa thấy tài liệu', () => {
  render();
  expect(mockLessonList).toHaveBeenCalled();
  expect(mockDocList).not.toHaveBeenCalled();
});

it('Thêm tài liệu mở màn thêm tài liệu của khoá', () => {
  const r = render();
  tab(r, 'Tài liệu');
  press(r, 'Thêm tài liệu');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/course/new', params: { courseId: 'c1' } });
});

it('Học khoá này: đặt làm khoá đang học rồi sang tab Học', () => {
  const r = render();
  press(r, 'Học khoá này');
  expect(mockPatch).toHaveBeenCalledWith({ activeCourseId: 'c1' });
  expect(mockNavigate).toHaveBeenCalledWith('/');
});

it('Xoá khoá học nằm trong menu Thêm', () => {
  const r = render();
  expect(texts(r)).not.toContain('Xoá khoá học');
  press(r, 'Thêm');
  expect(texts(r)).toContain('Xoá khoá học');
});

it('đổi mục rồi quay lại vẫn còn job đang chạy', () => {
  const r = render();
  tab(r, 'Tài liệu');
  act(() => mockStart!('j1'));
  tab(r, 'Bài học');
  mockJob.mockClear();
  mockStart = null;
  tab(r, 'Tài liệu');
  expect(mockJob).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'j1' }));
  expect(mockStart).toBeNull();
});

it('Sắp xếp bài tắt khi đổi mục', () => {
  mockLessons = [{ id: 'l1' }, { id: 'l2' }];
  const r = render();
  press(r, 'Thêm');
  press(r, 'Sắp xếp bài');
  expect(lastSorting()).toBe(true);
  tab(r, 'Tài liệu');
  tab(r, 'Bài học');
  expect(lastSorting()).toBe(false);
});

it('1 bài thì menu không có Sắp xếp', () => {
  mockLessons = [{ id: 'l1' }];
  const r = render();
  press(r, 'Thêm');
  expect(texts(r)).not.toContain('Sắp xếp bài');
});

it('người được chia sẻ: không có thanh mục, menu chỉ rời và báo cáo', () => {
  mockRole = { canEdit: false, isViewer: true, hidden: false };
  const r = render();
  expect(texts(r)).not.toContain('Tài liệu');
  expect(mockLessonList).toHaveBeenCalled();
  press(r, 'Thêm');
  expect(texts(r)).toEqual(expect.arrayContaining(['Rời khoá học', 'Báo cáo vi phạm']));
  expect(texts(r)).not.toContain('Xoá khoá học');
});

it('sang Bài học khi đang sinh: tiến trình vẫn theo dõi', () => {
  const r = render();
  tab(r, 'Tài liệu');
  act(() => mockStart!('j1'));
  mockJob.mockClear();
  tab(r, 'Bài học');
  expect(mockJob).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'j1' }));
});

it('đổi mục không gỡ thẻ sinh bài (tránh sinh lần hai khi đang tạo job)', () => {
  const r = render();
  tab(r, 'Tài liệu');
  mockStart = null;
  tab(r, 'Bài học');
  expect(mockStart).not.toBeNull();
});

it('còn 1 bài thì tự thoát sắp xếp', () => {
  mockLessons = [{ id: 'l1' }, { id: 'l2' }];
  const r = render();
  press(r, 'Thêm');
  press(r, 'Sắp xếp bài');
  expect(lastSorting()).toBe(true);
  mockLessons = [{ id: 'l1' }];
  press(r, 'Thêm');
  expect(lastSorting()).toBe(false);
});

it('khoá đã tải: menu có nút xoá bản tải', () => {
  mockDownloads = [{ courseId: 'c1' }];
  const r = render();
  press(r, 'Thêm');
  press(r, 'Xoá bản tải trên máy');
  expect(mockRemoveDownload).toHaveBeenCalledWith('c1');
});

it('menu mở bảng đổi ảnh và tên viết tắt; người được chia sẻ thì không có', () => {
  const r = render();
  press(r, 'Thêm');
  // Đợi bảng ⋯ đóng hẳn: iOS không mở được hai bảng chồng nhau.
  jest.useFakeTimers();
  press(r, 'Đổi ảnh, tên viết tắt');
  expect(mockLook.mock.calls.at(-1)![0].open).toBe(false);
  act(() => jest.runAllTimers());
  jest.useRealTimers();
  expect(mockLook.mock.calls.at(-1)![0].open).toBe(true);
  mockRole = { canEdit: false, isViewer: true, hidden: false };
  const v = render();
  press(v, 'Thêm');
  expect(texts(v)).not.toContain('Đổi ảnh, tên viết tắt');
});
