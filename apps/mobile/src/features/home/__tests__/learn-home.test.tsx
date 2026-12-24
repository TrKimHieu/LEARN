import { Screen } from '@/components/ui';
import { UnitDivider, UnitHeader } from '@/components/ui/unit-header';
import { StyleSheet } from 'react-native';
import { pathCurve } from '@/features/learning/path/path-logic';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ApiClientError } from '@/lib/api-client';
import { LearnHome } from '../components/learn-home';

const mockPush = jest.fn();
const mockMutate = jest.fn();
let mockPath: Record<string, unknown>;
let mockCourses: Record<string, unknown>;
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: undefined }),
  useCostLabel: () => (label: string) => label,
}));
jest.mock('@/features/onboarding/use-welcome', () => ({ useWelcome: () => undefined }));
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), navigate: jest.fn() },
  useIsFocused: () => mockFocused,
}));
let mockStreak = 3;
let mockFocused = true;
jest.mock('../use-today-plan', () => ({
  useTodayPlan: () => ({
    day: '2026-12-10',
    overview: {
      data: { activeStreak: mockStreak, lastStudyDay: '2026-12-09', streakFreezes: 1 },
      refetch: jest.fn(),
    },
  }),
}));
const mockMissing = jest.fn();
const mockSync = jest.fn();
jest.mock('../use-reminder-sync', () => ({ useReminderSync: (...a: unknown[]) => mockSync(...a) }));
jest.mock('@/features/courses/courses-api', () => ({
  useCourses: () => mockCourses,
  useDropMissingCourse: (missing: boolean) => mockMissing(missing),
  useCourseDocuments: () => ({
    data: mockDocs && { documents: mockDocs },
    isLoading: false,
    refetch: jest.fn(),
  }),
}));
let mockDocs: { status: string }[] | undefined = [{ status: 'EXTRACTED' }];
let mockLessonJob: { jobId: string | null; checking: boolean };
jest.mock('@/features/ai/lesson-job', () => ({
  useLessonJob: () => ({ ...mockLessonJob, setJobId: jest.fn() }),
}));
const mockGenCard = jest.fn((_: unknown) => null);
jest.mock('@/features/ai/components/generate-lessons-card', () => ({
  GenerateLessonsCard: (p: unknown) => mockGenCard(p),
}));
jest.mock('@/features/ai/components/ai-job-progress', () => ({ AiJobProgress: () => 'JOB' }));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: null, dailyGoalMinutes: 10, reminderHour: 21 } }),
  useCoursePath: () => mockPath,
  usePatchPrefs: () => ({ mutate: mockMutate, isError: false }),
  useGenerateUnit: () => ({ mutate: jest.fn() }),
}));
const mockMascot = jest.fn((_: { state: string }) => null);
jest.mock('@/components/mascot', () => ({ Mascot: (p: { state: string }) => mockMascot(p) }));
jest.mock('@/components/markdown', () => ({
  Markdown: () => null,
  useMarkdown: () => ({ tokens: [] }),
}));
jest.mock('@/components/update-notice', () => ({ UpdateNotice: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));
const mockBell = jest.fn(() => null);
jest.mock('@/features/notifications/notification-bell', () => ({
  NotificationBell: () => mockBell(),
}));

const lesson = (id: string, progressStatus: string, strength: number | null) => ({
  id,
  title: id,
  orderIndex: 0,
  status: 'PUBLISHED',
  exerciseCount: 1,
  confidence: 'HIGH',
  progressStatus,
  bestScore: null,
  strength,
});
const unit = (id: string, lessons: unknown[]) => ({
  id,
  title: id,
  orderIndex: 0,
  status: 'READY',
  guidebookMd: null,
  lessons,
  completedCount: 1,
  lessonCount: lessons.length,
  mastered: false,
});

function render(): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<LearnHome />);
  });
  return r;
}
const text = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string)
    .join('|');
const labels = (r: ReactTestRenderer) =>
  r.root
    .findAll(
      (n) =>
        typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function',
    )
    .map((n) => n.props.accessibilityLabel as string);

beforeEach(() => {
  mockDocs = [{ status: 'EXTRACTED' }];
  mockLessonJob = { jobId: null, checking: false };
  mockPush.mockClear();
  mockMascot.mockClear();
  mockCourses = {
    isSuccess: true,
    data: { courses: [{ id: 'c1', title: 'Sinh học', updatedAt: '2026-12-01' }] },
  };
  mockPath = {
    data: {
      courseId: 'c1',
      units: [
        unit('u1', [lesson('a', 'COMPLETED', 0.9), lesson('b', 'NOT_STARTED', null)]),
        unit('u2', [lesson('c', 'NOT_STARTED', null)]),
      ],
    },
    error: null,
    refetch: jest.fn(),
  };
});

it('vẽ lộ trình: số thứ tự liên tục, bài kế tiếp, mascot ngủ khi chuỗi chưa giữ hôm nay', () => {
  const r = render();
  const l = labels(r);
  expect(l).toEqual(
    expect.arrayContaining(['Bài 1: a, đã thuộc', 'Bài 2: b, bài tiếp theo', 'Bài 3: c, chưa học']),
  );
  expect(l).toContain('Khoá đang học: Sinh học. Đổi khoá');
  expect(mockMascot).toHaveBeenCalledWith(expect.objectContaining({ state: 'sleeping' }));
});

it('bấm bài mở màn bài học', () => {
  const r = render();
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === 'Bài 2: b, bài tiếp theo' && n.props.onPress)
      .props.onPress(),
  );
  expect(mockPush).toHaveBeenCalledWith(
    expect.objectContaining({ params: { courseId: 'c1', lessonId: 'b' } }),
  );
});

it('banner unit: chương và bài đang học', () => {
  expect(text(render())).toContain('Chương 1 · Bài 2/2');
});

it('chỉ banner nổi bật: chương có bài phía dưới là dòng kẻ, chương chưa tạo vẫn là thẻ', () => {
  const units = (mockPath.data as { units: object[] }).units;
  units.push({ ...unit('u3', []), status: 'PENDING' });
  const r = render();
  const titles = (type: React.ElementType) => r.root.findAllByType(type).map((n) => n.props.title);
  expect(titles(UnitDivider)).toEqual(['u2']);
  expect(titles(UnitHeader)).toEqual(['u3']);
});

it('máy chủ cũ chưa có /path (404): báo lỗi có Thử lại, không còn màn Hôm nay', () => {
  const { ApiClientError } = jest.requireActual('@/lib/api-client');
  mockPath = {
    data: undefined,
    error: new ApiClientError(404, 'NOT_FOUND', 'x'),
    refetch: jest.fn(),
  };
  const r = render();
  expect(labels(r)).toContain('Thử lại');
});

it('chưa có khoá nào: màn trống, nút Chọn tài liệu mở tạo khoá', () => {
  mockCourses = { isSuccess: true, data: { courses: [] } };
  const r = render();
  expect(text(r)).toContain('Bắt đầu bằng một tài liệu bạn đang cần học');
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === 'Chọn tài liệu' && n.props.onPress)
      .props.onPress(),
  );
  expect(mockPush).toHaveBeenCalledWith('/course/new');
});

it('chưa có khoá nào, tải lại hỏng: vẫn là màn trống, không kẹt khung xám', () => {
  mockCourses = { isSuccess: false, error: new Error('x'), data: { courses: [] } };
  expect(text(render())).toContain('Bắt đầu bằng một tài liệu bạn đang cần học');
});

it('luôn đồng bộ nhắc ôn', () => {
  mockCourses = { isSuccess: true, data: { courses: [] } };
  render();
  expect(mockSync).toHaveBeenLastCalledWith(expect.anything(), 21);
});

it('không tải được danh sách khoá: báo lỗi có Thử lại', () => {
  mockCourses = { isSuccess: false, error: new Error('x'), data: undefined, refetch: jest.fn() };
  expect(labels(render())).toContain('Thử lại');
});

it('khoá chưa có bài nào: hiện thẻ tạo bài học thay vì lộ trình trống', () => {
  mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
  render();
  expect(mockGenCard).toHaveBeenCalledWith(
    expect.objectContaining({ courseId: 'c1', hasExtractedDoc: true }),
  );
});

it('khoá mới đang tạo bài dở (vừa mở lại app): hiện tiến độ, không mời tạo lần nữa', () => {
  mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
  mockGenCard.mockClear();
  mockLessonJob = { jobId: null, checking: true };
  const r = render();
  expect(mockGenCard).not.toHaveBeenCalled();
  mockLessonJob = { jobId: 'j1', checking: false };
  act(() => r.update(<LearnHome />));
  expect(r.root.findAll((n) => n.props.jobId === 'j1').length).toBeGreaterThan(0);
  expect(mockGenCard).not.toHaveBeenCalled();
});

it.each([[[]], [[{ status: 'FAILED' }]]])(
  'khoá không có tài liệu dùng được (%j): có lối thêm tài liệu',
  (docs) => {
    mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
    mockDocs = docs;
    const r = render();
    act(() =>
      r.root
        .find((n) => n.props.accessibilityLabel === 'Thêm tài liệu' && n.props.onPress)
        .props.onPress(),
    );
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ params: { courseId: 'c1' } }));
  },
);

it('chương vừa tạo xong khi đang xem: ăn mừng một lần', () => {
  const done = mockPath;
  const units = (done.data as { units: { status: string }[] }).units;
  mockPath = {
    ...done,
    data: { courseId: 'c1', units: [units[0], { ...units[1], status: 'GENERATING' }] },
  };
  const r = render();
  expect(text(r)).not.toContain('đã sẵn sàng');
  mockPath = done;
  act(() => r.update(<LearnHome />));
  expect(text(r)).toContain('u2 đã sẵn sàng');
  expect(mockMascot).toHaveBeenCalledWith(expect.objectContaining({ state: 'celebrate' }));
  act(() => r.unmount());
});

const scrollTo = (r: ReactTestRenderer, y: number) => {
  const at = (testID: string, top: number) =>
    r.root
      .find((n) => n.props.testID === testID && n.props.onLayout)
      .props.onLayout({ nativeEvent: { layout: { y: top } } });
  act(() => {
    at('path', 0);
    at('unit-u1', 0);
    at('unit-u2', 500);
    r.root
      .findAll((n) => n.props.testID === 'divider-u2' && n.props.onLayout)
      .slice(0, 1)
      .forEach((n) => n.props.onLayout({ nativeEvent: { layout: { y: 0, height: 40 } } }));
    r.root
      .find((n) => typeof n.props.onScroll === 'function')
      .props.onScroll({
        nativeEvent: {
          contentOffset: { y },
          layoutMeasurement: { height: 600 },
          contentSize: { height: 3000 },
        },
      });
  });
};

it('mở màn là thấy bài cần học tiếp: cuộn tới một lần, sau đó không giật màn nữa', () => {
  const r = render();
  const scroller = r.root.findAll((n) => typeof n.instance?.scrollTo === 'function')[0]!.instance;
  const spy = jest.spyOn(scroller, 'scrollTo');
  const at = (testID: string, y: number) =>
    r.root
      .find((n) => n.props.testID === testID && n.props.onLayout)
      .props.onLayout({ nativeEvent: { layout: { y } } });
  jest.useFakeTimers();
  const layout = () =>
    act(() => {
      at('path', 0);
      at('unit-u1', 0);
      at('unit-u2', 500);
      at('next-lesson', 900);
      jest.runAllTimers();
    });
  layout();
  layout();
  jest.useRealTimers();
  expect(spy).toHaveBeenCalledTimes(1);
  const [to] = spy.mock.calls[0] as [{ y: number; animated: boolean }];
  expect(to.animated).toBe(false);
  expect(to.y).toBeGreaterThan(500);
  expect(to.y).toBeLessThan(900);
});

it('banner đổi tên đúng lúc dòng tên chương sau vừa khuất, cuộn ngược thì đổi lại', () => {
  const r = render();
  // Dòng "u2" nằm ở 516–556 (lề trên 16): còn thấy một phần thì chưa đổi.
  scrollTo(r, 550);
  expect(text(r)).toContain('Chương 1 · Bài 2/2');
  scrollTo(r, 556);
  expect(text(r)).toContain('Chương 2 · 1/1 bài');
  scrollTo(r, 0);
  expect(text(r)).toContain('Chương 1 · Bài 2/2');
});

it('màn Học bị che thì linh vật nghỉ', () => {
  render();
  expect(mockMascot).toHaveBeenLastCalledWith(expect.objectContaining({ paused: false }));
  mockFocused = false;
  render();
  mockFocused = true;
  expect(mockMascot).toHaveBeenLastCalledWith(expect.objectContaining({ paused: true }));
});

it('đổi tên banner khi cuộn không vẽ lại lộ trình và thanh đầu màn', () => {
  const r = render();
  scrollTo(r, 0);
  mockMascot.mockClear();
  mockBell.mockClear();
  scrollTo(r, 556);
  expect(text(r)).toContain('Chương 2 · 1/1 bài');
  expect(mockMascot).not.toHaveBeenCalled();
  expect(mockBell).not.toHaveBeenCalled();
});

it('chạm banner: danh sách chương kèm tiến độ, chọn chương thì đóng và nhảy tới', () => {
  const r = render();
  expect(text(r)).not.toContain('Các chương');
  const open = (label: string) =>
    act(() =>
      r.root.find((n) => n.props.accessibilityLabel === label && n.props.onPress).props.onPress(),
    );
  open('Chương 1: u1. Xem các chương');
  expect(text(r)).toContain('Các chương');
  expect(labels(r)).toEqual(
    expect.arrayContaining(['Chương 1: u1, 1/2 bài, đang học', 'Chương 2: u2, 1/1 bài']),
  );
  open('Chương 2: u2, 1/1 bài');
  expect(text(r)).not.toContain('Các chương');
  expect(text(r)).toContain('Chương 2 · 1/1 bài');
});

it('chương chưa tạo không lên banner: banner giữ chương có bài gần nhất', () => {
  const units = (mockPath.data as { units: object[] }).units;
  units[0] = { ...units[0], guidebookMd: '# a' };
  units[1] = { ...units[1], guidebookMd: '# b', status: 'PENDING', lessons: [], lessonCount: 0 };
  const r = render();
  scrollTo(r, 2400);
  expect(labels(r).filter((l) => l.startsWith('Tóm tắt'))).toEqual(['Tóm tắt: u1']);
  expect(text(r)).toContain('Chương 1 · Bài 2/2');
});

it('đường cong chạy liền qua các chương, không bắt đầu lại', () => {
  const r = render();
  const shift = (label: string) => {
    let n = r.root.find((x) => x.props.accessibilityLabel === label && x.props.onPress).parent;
    while (n && !StyleSheet.flatten(n.props.style)?.transform) n = n.parent;
    return StyleSheet.flatten(n!.props.style).transform[0].translateX;
  };
  // Bài 3 là bài đầu của chương 2: lệch theo vị trí thứ 3 của cả lộ trình.
  expect(shift('Bài 3: c, chưa học')).toBe(pathCurve(2) * 72);
});

it('khoá đang học vừa bị gỡ: tải lại danh sách khoá, không bắt bấm Thử lại', () => {
  mockCourses = { ...mockCourses, isFetching: true };
  mockPath = {
    data: undefined,
    error: new ApiClientError(404, 'NOT_FOUND', 'Không tìm thấy khóa học.'),
    refetch: jest.fn(),
  };
  const r = render();
  expect(mockMissing).toHaveBeenLastCalledWith(true);
  expect(text(r)).not.toContain('Không tải được lộ trình');
});

it('máy chủ hỏng khi làm mới: vẫn giữ lộ trình đã có trên máy', () => {
  mockCourses = { ...mockCourses, error: new Error('hỏng') };
  mockPath = { ...mockPath, error: new Error('hỏng') };
  expect(text(render())).not.toContain('Không tải được');
});

it('mất mạng, chưa có gì trên máy: báo lỗi có Thử lại, không chờ mãi', () => {
  const none = { data: undefined, error: null, isLoading: false, refetch: jest.fn() };
  const courses = mockCourses;
  mockPath = none;
  expect(text(render())).toContain('Không tải được lộ trình');
  mockCourses = none;
  expect(text(render())).toContain('Không tải được khoá học');
  mockCourses = courses;
});

const asViewer = () => {
  mockCourses = {
    isSuccess: true,
    data: { courses: [{ id: 'c1', title: 'Sinh học', updatedAt: '2026-12-01', access: 'VIEWER' }] },
  };
};

it('khoá người khác chia sẻ chưa có bài: không mời tạo bài vì máy chủ sẽ từ chối', () => {
  asViewer();
  mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
  mockGenCard.mockClear();
  expect(text(render())).toContain('Chủ khoá chưa tạo bài học nào');
  expect(mockGenCard).not.toHaveBeenCalled();
});

it('khoá người khác chia sẻ: chương chưa có bài không có nút tạo', () => {
  asViewer();
  const units = (mockPath.data as { units: object[] }).units;
  units.push({ ...unit('u3', []), status: 'PENDING' });
  expect(render().root.findByType(UnitHeader).props.onGenerate).toBeUndefined();
});

it('khoá chưa có bài mà không tải được tài liệu: có Thử lại, không bảo là chưa có tài liệu', () => {
  mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
  mockDocs = undefined;
  mockGenCard.mockClear();
  expect(labels(render())).toContain('Thử lại');
  expect(mockGenCard).not.toHaveBeenCalled();
});

it('chưa có khoá nào: kéo xuống là tải lại danh sách khoá', async () => {
  const refetch = jest.fn();
  mockCourses = { isSuccess: true, data: { courses: [] }, refetch };
  const r = render();
  await act(async () => {
    await r.root.findByType(Screen).props.onRefresh();
  });
  expect(refetch).toHaveBeenCalled();
});
