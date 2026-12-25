import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import { ApiClientError } from '@/lib/api-client';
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
let mockCourseError: unknown = null;
const mockMissing = jest.fn();
const mockMembersRefetch = jest.fn();
const mockLinkRefetch = jest.fn();
const mockSend = jest.fn();
let mockCourse: Record<string, unknown>;
const mockBlock = jest.fn();
const mockConfirmAction = jest.fn();
let mockFinished = false;
jest.mock('@/features/moderation/moderation-api', () => ({
  useBlockUser: () => ({
    mutate: (...a: unknown[]) => mockBlock(...a),
    isPending: false,
    error: null,
  }),
}));
let mockPath: unknown;
const mockDonePopup = jest.fn();
jest.mock('@/features/courses/components/course-done-popup', () => ({
  CourseDonePopup: () => {
    mockDonePopup();
    return null;
  },
}));
jest.mock('@/lib/dialog', () => ({ confirmAction: (o: unknown) => mockConfirmAction(o) }));
const q = (data: unknown) => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});
const m = () => ({ mutate: jest.fn(), isPending: false, error: null });
jest.mock('@/features/courses/courses-api', () => ({
  useCourse: () =>
    mockCourseError ? { ...q(mockCourse), isError: true, error: mockCourseError } : q(mockCourse),
  useCourseDocuments: () => q({ documents: [{ id: 'd1', status: 'EXTRACTED' }] }),
  useDeleteCourse: () => m(),
  useDropMissingCourse: (missing: boolean) => mockMissing(missing),
}));
const mockRemoveDownload = jest.fn();
let mockRemoveDownloadError: Error | null = null;
const mockConfirmRemove = jest.fn();
jest.mock('@/features/offline/confirm-remove-download', () => ({
  confirmRemoveDownload: () => mockConfirmRemove(),
}));
let mockDownloads: unknown[] = [];
jest.mock('@/features/offline/downloads-api', () => ({
  useDownloads: () => ({ data: mockDownloads }),
  useRemoveDownload: () => ({
    mutate: (...a: unknown[]) => mockRemoveDownload(...a),
    error: mockRemoveDownloadError,
  }),
}));
jest.mock('@/features/offline/course-download-button', () => ({
  CourseDownloadButton: (p: { children: React.ReactNode }) => p.children,
}));
jest.mock('@/features/sharing/sharing-api', () => ({
  useCourseMembers: () => ({ ...q({ members: [] }), refetch: mockMembersRefetch }),
  useHideCourse: () => m(),
  useUnhideCourse: () => m(),
  useLeaveCourse: () => m(),
}));
jest.mock('@/features/sharing/course-permissions', () => ({
  courseRole: () => mockRole,
}));
jest.mock('@/features/learning/learning-api', () => ({
  useLessons: () => q({ lessons: mockLessons }),
}));
let mockActive: string | null = null;
jest.mock('@/features/learning/path/path-api', () => ({
  useCoursePath: () => ({ data: mockPath }),
  usePrefs: () => ({ data: { activeCourseId: mockActive } }),
  usePatchPrefs: () => ({ mutate: (...a: unknown[]) => mockPatch(...a) }),
}));
jest.mock('@/features/learning/path/use-next-up', () => ({
  useNextUp: () => ({ lesson: '/course/c1/lesson/l1', finished: mockFinished }),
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
const mockAsk = jest.fn((_: boolean) => null);
let mockRunning: string | null = null;
jest.mock('@/features/ai/lesson-job', () => ({
  useLessonJob: () => {
    const [jobId, setJobId] = jest.requireActual('react').useState(mockRunning);
    return { jobId, setJobId, checking: false };
  },
}));
const mockLook = jest.fn((_: { open: boolean }) => null);
jest.mock('@/features/courses/components/course-look-sheet', () => ({
  CourseLookSheet: (p: { open: boolean }) => mockLook(p),
}));
jest.mock('@/features/sharing/share-panel', () => ({
  SharePanel: () => null,
  useShareLinkSender: () => ({
    url: null,
    refetch: mockLinkRefetch,
    send: mockSend,
    sending: false,
    error: null,
  }),
}));
jest.mock('@/features/feedback/feedback-prompt', () => ({
  FeedbackPrompt: (p: { when: boolean }) => mockAsk(p.when),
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
  mockCourse = { id: 'c1', title: 'Sinh học', access: 'OWNER', hidden: false, ownerName: null };
  mockFinished = false;
  mockLessons = [];
  mockRole = { canEdit: true, isViewer: false, hidden: false };
  mockStart = null;
  mockRunning = null;
  mockDownloads = [];
});

it('mặc định Bài học; chưa thấy tài liệu', () => {
  mockLessons = [{ id: 'l1' }];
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
  mockLessons = [{ id: 'l1' }];
  const r = render();
  press(r, 'Học khoá này');
  expect(mockPatch).toHaveBeenCalledWith({ activeCourseId: 'c1' });
  expect(mockNavigate).toHaveBeenCalledWith('/');
});

it('khoá đang học rồi: Học tiếp mở thẳng bài đang dở, không ghé tab Học', () => {
  mockLessons = [{ id: 'l1' }];
  mockActive = 'c1';
  const r = render();
  mockActive = null;
  press(r, 'Học tiếp');
  expect(mockNavigate).toHaveBeenCalledWith('/course/c1/lesson/l1');
  expect(mockPatch).not.toHaveBeenCalled();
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

it('khoá trống đang tạo bài: mục Bài học hiện tiến độ thay cho lời mời tạo bài', () => {
  mockRunning = 'j9';
  const r = render();
  expect(mockLessonList).not.toHaveBeenCalled();
  const hidden = r.root.findAll(
    (n) => (n.props.style as { display?: string } | undefined)?.display === 'none',
  );
  expect(mockJob).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'j9' }));
  expect(hidden.some((n) => n.findAll((c) => c.props.jobId === 'j9').length > 0)).toBe(false);
});

it('khoá chưa có bài: tạo bài ngay tại mục Bài học, không mời "Học tiếp"', () => {
  mockActive = 'c1';
  const r = render();
  mockActive = null;
  expect(mockLessonList).not.toHaveBeenCalled();
  const hidden = r.root.findAll(
    (n) => (n.props.style as { display?: string } | undefined)?.display === 'none',
  );
  expect(mockStart).not.toBeNull();
  expect(hidden.some((n) => n.findAll((c) => !!c.props.onStarted).length > 0)).toBe(false);
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Học tiếp')).toHaveLength(0);
});

it('chỉ hỏi bài học có hữu ích không khi đã học xong ít nhất một bài', () => {
  mockLessons = [{ id: 'l1', progressStatus: 'NOT_STARTED' }];
  const r = render();
  expect(mockAsk).toHaveBeenLastCalledWith(false);
  mockLessons = [{ id: 'l1', progressStatus: 'COMPLETED' }];
  act(() => r.update(<CourseDetailScreen />));
  expect(mockAsk).toHaveBeenLastCalledWith(true);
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

it('đang sắp xếp: nút Xong nằm ngay trên đầu màn', () => {
  mockLessons = [{ id: 'l1' }, { id: 'l2' }];
  const r = render();
  press(r, 'Thêm');
  press(r, 'Sắp xếp bài');
  press(r, 'Xong');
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

it('sang Bài học khi đang tạo: tiến trình vẫn theo dõi', () => {
  const r = render();
  tab(r, 'Tài liệu');
  act(() => mockStart!('j1'));
  mockJob.mockClear();
  tab(r, 'Bài học');
  expect(mockJob).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'j1' }));
});

it('đổi mục không gỡ thẻ tạo bài (tránh tạo lần hai khi đang tạo job)', () => {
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
  act(() => r.update(<CourseDetailScreen />));
  expect(lastSorting()).toBe(false);
});

it('khoá đã tải: menu có nút xoá bản tải, hỏi trước; hỏng thì báo', async () => {
  mockDownloads = [{ courseId: 'c1' }];
  const r = render();
  press(r, 'Thêm');
  mockConfirmRemove.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await act(async () => press(r, 'Xoá bản tải trên máy'));
  expect(mockRemoveDownload).not.toHaveBeenCalled();
  press(r, 'Thêm');
  await act(async () => press(r, 'Xoá bản tải trên máy'));
  expect(mockRemoveDownload).toHaveBeenCalledWith('c1');
  mockRemoveDownloadError = new Error('đầy');
  act(() => r.update(<CourseDetailScreen />));
  expect(
    r.root.findAll((n) => n.props.children === 'Không xoá được bản tải, vui lòng thử lại.').length,
  ).toBeGreaterThan(0);
  mockRemoveDownloadError = null;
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

it('nút học ghim dưới đáy, trong tầm ngón cái', () => {
  mockLessons = [{ id: 'l1' }];
  mockActive = 'c1';
  expect(isPinned(render(), 'Học tiếp')).toBe(true);
});

it('mục Chia sẻ: nút ghim ở đáy là Gửi link, không phải Học tiếp', () => {
  mockLessons = [{ id: 'l1' }];
  const r = render();
  tab(r, 'Chia sẻ');
  expect(isPinned(r, 'Gửi link')).toBe(true);
  expect(texts(r)).not.toContain('Học khoá này');
  press(r, 'Gửi link');
  expect(mockSend).toHaveBeenCalledTimes(1);
});

it('mở mục Chia sẻ và kéo làm mới: tải lại người đang học và link', async () => {
  const r = render();
  tab(r, 'Chia sẻ');
  expect(mockMembersRefetch).toHaveBeenCalledTimes(1);
  await act(async () => {
    await r.root.findAll((n) => typeof n.props.onRefresh === 'function')[0]!.props.onRefresh();
  });
  expect(mockMembersRefetch).toHaveBeenCalledTimes(2);
  expect(mockLinkRefetch).toHaveBeenCalled();
});

it('chỉ hỏi ý kiến về bài học ở mục Bài học', () => {
  mockLessons = [{ id: 'l1', progressStatus: 'COMPLETED' }];
  const r = render();
  expect(mockAsk).toHaveBeenLastCalledWith(true);
  tab(r, 'Chia sẻ');
  expect(mockAsk).toHaveBeenLastCalledWith(false);
});

it('đang mở mà bị gỡ khỏi khoá: bỏ nút ⋯ trên đầu màn vì không còn gì để bấm', () => {
  mockCourseError = new ApiClientError(404, 'NOT_FOUND', 'x');
  const r = render();
  mockCourseError = null;
  expect(texts(r)).toContain('Không mở được khoá học');
  expect(mockMissing).toHaveBeenLastCalledWith(true);
  // Header giữ options cũ khi màn đổi nội dung, nên phải gỡ hẳn.
  const header = r.root.findAll((n) => n.props.options && 'headerRight' in n.props.options);
  expect(header.length).toBeGreaterThan(0);
  expect(header[0]!.props.options.headerRight).toBeUndefined();
});

it('máy chủ hỏng khi làm mới: khoá đang xem không biến mất', () => {
  mockCourseError = new ApiClientError(503, 'UNAVAILABLE', 'hỏng');
  const text = texts(render());
  mockCourseError = null;
  expect(text).not.toContain('Không tải được khoá học');
});

it('khoá đang học đã xong hết: nút ghi Ôn lại', () => {
  mockLessons = [{ id: 'l1' }];
  mockActive = 'c1';
  mockFinished = true;
  const r = render();
  mockActive = null;
  press(r, 'Ôn lại');
  expect(mockNavigate).toHaveBeenCalledWith('/course/c1/lesson/l1');
});

describe('chặn chủ khoá', () => {
  beforeEach(() => {
    mockRole = { canEdit: false, isViewer: true, hidden: false };
    mockCourse = { ...mockCourse, access: 'VIEWER', ownerName: 'Lan', ownerId: 'u9' };
  });
  it('hỏi lại, nói rõ hậu quả, rồi mới chặn', async () => {
    const r = render();
    press(r, 'Thêm');
    mockConfirmAction.mockResolvedValueOnce(false);
    await act(async () => press(r, 'Chặn Lan'));
    expect(mockConfirmAction.mock.calls[0][0].message).toContain('mất khoá học');
    expect(mockBlock).not.toHaveBeenCalled();
    press(r, 'Thêm');
    mockConfirmAction.mockResolvedValueOnce(true);
    await act(async () => press(r, 'Chặn Lan'));
    expect(mockBlock).toHaveBeenCalledWith('u9', expect.anything());
  });
  it('máy chủ cũ chưa gửi mã chủ khoá: ẩn mục chặn', () => {
    delete mockCourse.ownerId;
    const r = render();
    press(r, 'Thêm');
    expect(texts(r)).not.toContain('Chặn Lan');
  });
});

it('khoá đã học hết: có dòng mở lại thông báo để xem và chia sẻ', () => {
  mockLessons = [{ id: 'l1' }];
  expect(texts(render())).not.toContain('Đã học hết khoá');
  mockPath = { units: [{ lessons: [{ id: 'l1', progressStatus: 'COMPLETED' }] }] };
  const r = render();
  mockPath = undefined;
  expect(mockDonePopup).not.toHaveBeenCalled();
  press(r, 'Đã học hết khoá');
  expect(mockDonePopup).toHaveBeenCalled();
});
