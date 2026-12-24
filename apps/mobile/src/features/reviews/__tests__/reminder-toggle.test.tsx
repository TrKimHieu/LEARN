import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ReminderToggle } from '../components/review-entry';

let mockEnabled = false;
const mockSet = jest.fn();
const mockPatch = jest.fn();
jest.mock('../reminder', () => ({
  REMINDER_HOUR: 19,
  useReviewReminder: () => ({ enabled: mockEnabled, set: mockSet }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePrefs: () => ({ data: { reminderHour: 20 } }),
  usePatchPrefs: () => ({ mutate: mockPatch, isError: false }),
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

let r: ReactTestRenderer;
const open = () =>
  act(() => {
    r = create(<ReminderToggle />);
  });
const press = (label: string) =>
  act(() => {
    r.root
      .findAll(
        (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
      )[0]!
      .props.onPress();
  });
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockSet.mockResolvedValue(true);
});
afterEach(() => {
  act(() => r.unmount());
  jest.useRealTimers();
});

const spin = (action: 'increment' | 'decrement') =>
  act(() => {
    r.root
      .findAll(
        (n) => n.props.accessibilityRole === 'adjustable' && n.props.onAccessibilityAction,
      )[0]!
      .props.onAccessibilityAction({ nativeEvent: { actionName: action } });
  });

it('đang tắt: cuộn tới giờ khác rồi bấm bật', async () => {
  mockEnabled = false;
  open();
  press('Nhắc học, Tắt');
  spin('increment');
  expect(mockPatch).not.toHaveBeenCalled();
  press('Nhắc lúc 21:00');
  await act(async () => jest.runOnlyPendingTimers());
  expect(mockPatch).toHaveBeenCalledWith({ reminderHour: 21 });
  expect(mockSet).toHaveBeenCalledWith(true);
});

it('đang bật: hiện giờ, tắt được trong bảng', async () => {
  mockEnabled = true;
  open();
  press('Nhắc học, 20:00');
  press('Tắt nhắc học');
  await act(async () => jest.runOnlyPendingTimers());
  expect(mockSet).toHaveBeenCalledWith(false);
});
