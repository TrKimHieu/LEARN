import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MeCard, StreakGoal } from '../me-card';

const mockPatch = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/features/learning/learning-api', () => ({
  useProgressOverview: () => ({ data: { activeStreak: 9, streakFreezes: 2 } }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: null, dailyGoalMinutes: 10 } }),
  usePatchPrefs: () => ({
    mutate: (...a: unknown[]) => mockPatch(...a),
    isPending: false,
    isError: false,
  }),
}));
let mockRole = 'USER';
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { role: mockRole, displayName: 'Hiếu' } }),
}));
jest.mock('@/features/settings/subscription-api', () => ({
  useSubscription: () => ({ data: { planCode: 'FREE' } }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const byLabel = (r: ReactTestRenderer, label: string) =>
  r.root.find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');

it('chọn mục tiêu mỗi ngày: PATCH prefs; mục đang chọn có selected', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<StreakGoal />);
  });
  expect(byLabel(r, '10 phút mỗi ngày').props.accessibilityState).toEqual({ checked: true });
  act(() => byLabel(r, '15 phút mỗi ngày').props.onPress());
  expect(mockPatch).toHaveBeenCalledWith({ dailyGoalMinutes: 15 });
});

it('bấm chip chuỗi mở sheet giải thích chuỗi và giữ chuỗi', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<StreakGoal />);
  });
  act(() => byLabel(r, 'Chuỗi 9 ngày học. Xem chi tiết').props.onPress());
  const text = JSON.stringify(r.toJSON());
  expect(text).toContain('Học mỗi ngày để giữ chuỗi');
  expect(text).toContain('Còn 2 ngày được nghỉ mà không mất chuỗi');
});

it('Quản trị chỉ hiện với ADMIN', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<MeCard />);
  });
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Quản trị')).toHaveLength(0);
  mockRole = 'ADMIN';
  act(() => r.update(<MeCard />));
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Quản trị').length).toBeGreaterThan(
    0,
  );
});

it('G7: không còn Pomodoro và Bạn học', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<MeCard />);
  });
  const text = JSON.stringify(r.toJSON());
  expect(text).not.toContain('Pomodoro');
  expect(text).not.toContain('Bạn học');
});

it('hồ sơ: tên, gói (Nâng cấp), lối Thông báo/Cài đặt; chuỗi và mục tiêu ở tab Tiến độ', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<MeCard />);
  });
  const texts = r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
  expect(texts).toContain('Hiếu');
  expect(texts).not.toContain('Mục tiêu mỗi ngày');
  expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Tiến độ theo khoá')).toHaveLength(0);
  act(() => byLabel(r, 'Gói Free. Nâng cấp').props.onPress());
  expect(mockPush).toHaveBeenCalledWith('/pricing');
  act(() => byLabel(r, 'Cài đặt và tài khoản').props.onPress());
  expect(mockPush).toHaveBeenCalledWith('/settings');
});
