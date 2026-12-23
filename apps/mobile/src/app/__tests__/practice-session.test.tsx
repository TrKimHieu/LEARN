import { onlineManager } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import PracticeScreen from '../course/[courseId]/lesson/[lessonId]/practice';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), setParams: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ courseId: 'c1', lessonId: 'l1' }),
}));
jest.mock('@/features/exercises/exercises-api', () => ({
  useExercise: () => ({ data: { id: 'e1', questions: [], exercises: [] } }),
}));
jest.mock('@/features/learning/learning-api', () => ({
  useLessons: () => ({ data: { lessons: [] } }),
}));
jest.mock('@/features/exercises/components/quick-session', () => ({ QuickSession: () => 'quick' }));
jest.mock('@/features/exercises/components/exercise-session', () => ({
  ExerciseSession: () => 'exam',
}));
jest.mock('@/features/exercises/components/result-view', () => ({ ResultView: () => null }));
jest.mock('@/components/ui', () => ({
  Button: () => null,
  EmptyState: () => null,
  ErrorState: () => null,
  IconButton: () => null,
  LoadingState: () => null,
  Screen: () => null,
  Sheet: () => null,
}));

afterEach(() => act(() => onlineManager.setOnline(true)));

it.each([
  [false, 'exam'],
  [true, 'quick'],
])('mạng đổi giữa chừng (lúc mở online=%s) không thay phiên đang làm', (online, kind) => {
  onlineManager.setOnline(online);
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<PracticeScreen />);
  });
  expect(r.toJSON()).toBe(kind);
  act(() => onlineManager.setOnline(!online));
  expect(r.toJSON()).toBe(kind);
  act(() => r.unmount());
});
