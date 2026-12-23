import { UnitHeader } from '@/components/ui/unit-header';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { LearnHome } from '../components/learn-home';

const mockPush = jest.fn();
const mockMutate = jest.fn();
let mockPath: Record<string, unknown>;
let mockCourses: Record<string, unknown>;
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: undefined }),
  useCostLabel: () => (label: string) => label,
}));
jest.mock('@/features/game/components/hearts-chip', () => ({ HeartsChip: () => null }));
jest.mock('@/features/game/components/unit-chest', () => ({ UnitChest: () => null }));
jest.mock('@/features/onboarding/use-welcome', () => ({ useWelcome: () => undefined }));
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), navigate: jest.fn() },
}));
let mockStreak = 3;
jest.mock('../use-today-plan', () => ({
  useTodayPlan: () => ({
    day: '2026-12-10',
    overview: {
      data: { activeStreak: mockStreak, lastStudyDay: '2026-12-09', streakFreezes: 1 },
      refetch: jest.fn(),
    },
  }),
}));
const mockSync = jest.fn();
jest.mock('../use-reminder-sync', () => ({ useReminderSync: (...a: unknown[]) => mockSync(...a) }));
jest.mock('@/features/courses/courses-api', () => ({
  useCourses: () => mockCourses,
  useCourseDocuments: () => ({ data: { documents: [{ status: 'EXTRACTED' }] }, isLoading: false }),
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
jest.mock('@/features/notifications/notification-bell', () => ({ NotificationBell: () => null }));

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

it('chương của banner không vẽ thêm tiêu đề chương thứ hai', () => {
  const headers = render()
    .root.findAllByType(UnitHeader)
    .map((n) => n.props.title);
  expect(headers).toEqual(['u2']);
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

it('luôn đồng bộ nhắc ôn', () => {
  mockCourses = { isSuccess: true, data: { courses: [] } };
  render();
  expect(mockSync).toHaveBeenLastCalledWith(expect.anything(), 21);
});

it('không tải được danh sách khoá: báo lỗi có Thử lại', () => {
  mockCourses = { isSuccess: false, error: new Error('x'), data: undefined, refetch: jest.fn() };
  expect(labels(render())).toContain('Thử lại');
});

it('khoá chưa có bài nào: hiện thẻ sinh bài học thay vì lộ trình trống', () => {
  mockPath = { data: { courseId: 'c1', units: [] }, error: null, refetch: jest.fn() };
  render();
  expect(mockGenCard).toHaveBeenCalledWith(
    expect.objectContaining({ courseId: 'c1', hasExtractedDoc: true }),
  );
});

it('người mới chuỗi 0 ngày: không hiện chip chuỗi', () => {
  const json = () =>
    render()
      .root.findAll((n) => typeof n.props.children === 'string')
      .map((n) => n.props.children as string)
      .join('|');
  mockStreak = 0;
  const zero = json();
  mockStreak = 3;
  expect(zero).not.toContain('ngày liên tiếp');
  expect(json()).toContain('3 ngày liên tiếp');
});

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

it('cuộn tới chương nào thì banner dính đầu màn đổi theo chương đó', () => {
  const r = render();
  scrollTo(r, 520);
  expect(text(r)).toContain('Chương 2 · 1/1 bài');
  scrollTo(r, 0);
  expect(text(r)).toContain('Chương 1 · Bài 2/2');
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
