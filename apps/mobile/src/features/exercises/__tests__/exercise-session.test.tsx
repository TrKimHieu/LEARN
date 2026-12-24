import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { ExerciseRead } from '@/contracts';
import { Button, InlineError } from '@/components/ui';
import { ExerciseSession } from '../components/exercise-session';

const mockSubmit = jest.fn();
let mockCards: { value: unknown; missing: boolean; onChange: (a: unknown) => void }[] = [];
jest.mock('expo-haptics', () => ({
  notificationAsync: async () => undefined,
  NotificationFeedbackType: { Success: 's', Warning: 'w' },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: () => undefined, STOP_PRACTICE: {} }));
jest.mock('@/lib/today-store', () => ({ markTodayDone: async () => undefined }));
jest.mock('@/lib/offline/network', () => ({ useIsOnline: () => false }));
jest.mock('@/features/offline/offline-provider', () => ({
  useOffline: () => ({ kv: null, pendingCount: 1 }),
}));
jest.mock('@/features/study/study-api', () => ({ useTermHints: () => undefined }));
jest.mock('../exercises-api', () => ({
  useSubmitExercise: () => ({ mutateAsync: mockSubmit, isPending: false }),
  useGradesOffline: () => false,
}));
jest.mock('../components/exercise-picker', () => ({ ExercisePicker: () => null }));
jest.mock('../components/result-view', () => ({ ResultView: () => null }));
jest.mock('../components/question-card', () => ({
  QuestionCard: (p: (typeof mockCards)[number] & { index: number }) => {
    mockCards[p.index - 1] = p;
    return null;
  },
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const data = {
  id: 'EX',
  title: 'Bài tập',
  passScore: 70,
  exercises: [],
  questions: [{ id: 'q1', type: 'SHORT_ANSWER', prompt: 'P', options: [] }],
} as unknown as ExerciseRead;
const type = (text: string) =>
  act(() => mockCards[0]!.onChange({ type: 'SHORT_ANSWER', questionId: 'q1', text }));

let tree: ReactTestRenderer;
const submit = () => act(async () => tree.root.findByType(Button).props.onPress());
beforeEach(() => {
  mockSubmit.mockReset();
  mockCards = [];
  act(() => {
    tree = create(
      <ExerciseSession courseId="C" lessonId="L" data={data} onOpenExercise={jest.fn()} />,
    );
  });
});
afterEach(() => act(() => tree.unmount()));

it('ô chữ đã xoá trống là chưa trả lời: không nộp; trả lời xong thì hết câu báo lỗi', async () => {
  type('  ');
  await submit();
  expect(mockSubmit).not.toHaveBeenCalled();
  expect(mockCards[0]!.missing).toBe(true);
  expect(tree.root.findAllByType(InlineError)).toHaveLength(1);
  type('x');
  expect(tree.root.findAllByType(InlineError)).toHaveLength(0);
});

it('đã lưu chờ mạng thì không sửa đáp án được nữa', async () => {
  mockSubmit.mockResolvedValue(undefined);
  type('x');
  await submit();
  type('y');
  expect(mockCards[0]!.value).toMatchObject({ text: 'x' });
});
