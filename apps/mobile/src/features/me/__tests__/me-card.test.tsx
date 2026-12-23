import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { StreakGoal } from '../me-card';

const mockPatch = jest.fn();
let mockOverview = { activeStreak: 9, streakFreezes: 2 };
jest.mock('@/features/learning/learning-api', () => ({
  useProgressOverview: () => ({ data: mockOverview }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { activeCourseId: null, dailyGoalMinutes: 10 } }),
  usePatchPrefs: () => ({
    mutate: (...a: unknown[]) => mockPatch(...a),
    isPending: false,
    isError: false,
  }),
}));
jest.mock('@/features/game/components/hearts-chip', () => ({ HeartsChip: () => 'TIM' }));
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
  expect(text).toContain('đều giữ chuỗi');
  expect(text).toContain('Còn 2 ngày được nghỉ mà không mất chuỗi');
});

it('chuỗi 0 ngày thì không hiện', () => {
  mockOverview = { activeStreak: 0, streakFreezes: 0 };
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<StreakGoal />);
  });
  expect(JSON.stringify(r.toJSON())).not.toContain('ngày liên tiếp');
  expect(JSON.stringify(r.toJSON())).toContain('TIM');
});
