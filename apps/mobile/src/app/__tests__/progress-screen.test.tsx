import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { StudyStats } from '@/contracts';
import { light } from '@/theme/tokens';
import ProgressScreen from '../(tabs)/progress';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockPatch = jest.fn();
const mockClaim = jest.fn();
const mockIcon = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockNavigate(...a),
  },
}));
const today = new Date().toISOString().slice(0, 10);
let mockOverview: Record<string, unknown> | undefined;
let mockStats: StudyStats;
let mockQuests: Record<string, unknown>[];
let mockCourses: { id: string; updatedAt: string }[];
const mockLesson = (id: string, progressStatus: string) => ({ id, progressStatus, strength: 1 });
jest.mock('@/features/learning/learning-api', () => ({
  useProgressOverview: () => ({ data: mockOverview }),
}));
jest.mock('@/lib/today-store', () => ({ todayKey: () => new Date().toISOString().slice(0, 10) }));
jest.mock('@/features/courses/courses-api', () => ({
  useCourses: () => ({ data: { courses: mockCourses }, isSuccess: true }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: 'c1', dailyGoalMinutes: 20 } }),
  usePatchPrefs: () => ({ mutate: (...a: unknown[]) => mockPatch(...a), isError: false }),
  useCoursePath: (id: string | null) => ({
    data: id
      ? { units: [{ lessons: [mockLesson('l1', 'COMPLETED'), mockLesson('l2', 'NOT_STARTED')] }] }
      : undefined,
  }),
}));
jest.mock('@/features/game/game-api', () => ({
  useGame: () => ({ data: { quests: mockQuests, questsThisMonth: 4 } }),
  useClaimQuest: () => ({ mutate: (...a: unknown[]) => mockClaim(...a), isPending: false }),
}));
jest.mock('@/features/study/study-api', () => ({ useStudyStats: () => ({ data: mockStats }) }));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: (p: unknown) => (mockIcon(p), null) }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const week = (...minutes: number[]) =>
  minutes.map((m, i) => ({ day: `2026-12-${18 + i}`, minutes: m }));
const unit = (id: string, correct: number) => ({
  unitId: id,
  unitTitle: `Chương ${id}`,
  courseId: 'c1',
  courseTitle: 'Tạo',
  correct,
  total: 10,
  practiceLessonId: `bai-${id}`,
});
const quest = (code: string, progress: number, target: number, claimed = false) => ({
  code,
  title: code,
  progress,
  target,
  xp: 5,
  claimed,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCourses = [{ id: 'c1', updatedAt: '2026-12-01' }];
  mockOverview = {
    activeStreak: 3,
    streakFreezes: 1,
    lastStudyDay: today,
    minutesToday: 7,
    totalLessons: 24,
  };
  mockQuests = [quest('GOAL', 7, 20), quest('PASS_1', 0, 1), quest('REVIEW_10', 2, 10)];
  mockStats = {
    days: week(0, 0, 3, 0, 0, 0, 7),
    previousMinutes: 4,
    masteredLessons: 5,
    units: [unit('gioi', 10), unit('kha', 6), unit('yeu', 2)],
    weakConcepts: [
      {
        courseId: 'c1',
        courseTitle: 'Tạo',
        term: 'Lục lạp',
        definition: 'Quang hợp',
        wrongCount: 4,
      },
    ],
  };
});

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<ProgressScreen />);
  });
  return r;
};
const text = (r: ReactTestRenderer) =>
  JSON.stringify(r.toJSON(), (k, v) => (k === 'refreshControl' ? undefined : v));
const press = (r: ReactTestRenderer, label: RegExp) =>
  act(() =>
    r.root
      .findAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          label.test(n.props.accessibilityLabel ?? n.props.label ?? ''),
      )[0]!
      .props.onPress(),
  );
const flame = () => mockIcon.mock.calls.filter(([i]) => i.name === 'flame').at(-1)![0].color;

it('Học tiếp mở bài chưa xong đầu tiên', () => {
  press(render(), /^Học tiếp$/);
  expect(mockPush).toHaveBeenCalledWith(
    expect.objectContaining({ params: { courseId: 'c1', lessonId: 'l2' } }),
  );
});

it('chưa có khoá thì nút mời thêm tài liệu', () => {
  mockCourses = [];
  press(render(), /^Thêm tài liệu$/);
  expect(mockPush).toHaveBeenCalledWith('/course/new');
});

it('ngọn lửa sáng khi hôm nay đã học, xám khi chưa', () => {
  render();
  expect(flame()).toBe(light.flameIcon);
  mockOverview!.lastStudyDay = '2020-01-01';
  render();
  expect(flame()).toBe(light.lineStrong);
});

it('mục tiêu chỉ đổi sau khi mở bảng chọn', () => {
  const r = render();
  expect(text(r)).not.toContain('15 phút mỗi ngày');
  press(r, /^Đổi mục tiêu/);
  press(r, /^15 phút mỗi ngày$/);
  expect(mockPatch).toHaveBeenCalledWith({ dailyGoalMinutes: 15 }, expect.anything());
});

it('nhiệm vụ: bỏ dòng số phút, chạm là đi làm, không nói XP hay tim', () => {
  const r = render();
  expect(text(r)).not.toMatch(/GOAL|XP|tim\b/);
  press(r, /^PASS_1/);
  expect(mockPush).toHaveBeenLastCalledWith(
    expect.objectContaining({ params: { courseId: 'c1', lessonId: 'l2' } }),
  );
  press(r, /^REVIEW_10/);
  expect(mockNavigate).toHaveBeenLastCalledWith('/practice');
});

it('nhiệm vụ xong thì tự ghi nhận, không bắt bấm nhận', () => {
  mockQuests = [quest('PASS_1', 1, 1), quest('REVIEW_10', 10, 10, true)];
  render();
  expect(mockClaim).toHaveBeenCalledTimes(1);
  expect(mockClaim).toHaveBeenCalledWith('PASS_1');
});

it('biểu đồ so với mục tiêu nên 7 phút không đầy khung, và so với tuần trước', () => {
  const r = render();
  expect(text(r)).toContain('Hơn 7 ngày trước đó 6 phút');
  const bar = r.root.findAll((n) => n.props.testID === 'bar-2026-12-24')[0]!;
  expect(parseFloat(bar.props.style.height)).toBeLessThan(40);
});

it('Cần ôn: chương yếu nhất đứng đầu, bỏ chương đã vững, chạm là luyện', () => {
  const r = render();
  const out = text(r);
  expect(out.indexOf('Chương yeu')).toBeLessThan(out.indexOf('Chương kha'));
  expect(out).not.toContain('Chương gioi');
  press(r, /^Chương yeu/);
  expect(mockPush).toHaveBeenLastCalledWith(
    expect.objectContaining({ params: { courseId: 'c1', lessonId: 'bai-yeu' } }),
  );
  press(r, /^Lục lạp/);
  expect(mockPush).toHaveBeenLastCalledWith('/course/c1/concepts');
});

it('đã thuộc hiện trên tổng số bài; lịch sử gọn một dòng', () => {
  const r = render();
  expect(text(r)).toContain('5/24');
  press(r, /^Lịch sử làm bài$/);
  expect(mockPush).toHaveBeenLastCalledWith('/history');
});

it('chưa tải được số liệu hôm nay thì không nói chuỗi đã về 0', () => {
  mockOverview = undefined;
  const r = render();
  expect(text(r)).not.toContain('0 ngày liên tiếp');
  expect(text(r)).toContain('– ngày liên tiếp');
});
