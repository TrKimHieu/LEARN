import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { ReviewQueueItem } from '@/contracts';
import { Button, EmptyState } from '@/components/ui';
import { ApiClientError } from '@/lib/api-client';
import { ReviewSession } from '../components/review-session';
import { SwipeCard } from '@/features/flashcards/components/swipe-card';

const mockMutate = jest.fn();
const mockPush = jest.fn();
jest.mock('../reviews-api', () => ({
  itemId: jest.requireActual('../reviews-api').itemId,
  useSubmitReview: () => ({ mutateAsync: (...a: unknown[]) => mockMutate(...a), isPending: false }),
}));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockPush(...a),
  },
}));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/theme/layout', () => ({
  ...jest.requireActual('@/theme/layout'),
  useLayout: () => jest.requireActual('@/theme/layout').layoutFor(400, 800),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/components/ui/screen', () => ({
  Screen: ({ children }: { children: React.ReactNode }) =>
    jest
      .requireActual('react')
      .createElement(jest.requireActual('react-native').View, null, children),
  PageHeader: () => null,
}));

const card = (id: string): ReviewQueueItem => ({
  kind: 'question',
  questionId: id,
  prompt: `Hỏi ${id}`,
  type: 'SHORT',
  answerText: `Đáp ${id}`,
  explanation: null,
  courseId: 'c',
  courseTitle: 'C',
  lessonId: 'l',
  lessonTitle: 'L',
  dueAt: '2026-11-09T00:00:00.000Z',
  intervalDays: 1,
  repetitions: 1,
});

let tree: ReactTestRenderer;
beforeEach(() => {
  jest.clearAllMocks();
  mockMutate.mockResolvedValue(undefined);
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
});

const json = () => JSON.stringify(tree.toJSON());
const labels = () => tree.root.findAllByType(Button).map((b) => b.props.label as string);
// Bấm nút lật thật của FlipCard: cùng đường với TalkBack/VoiceOver (onPress), không qua cử chỉ chạm.
const flip = () =>
  act(() => {
    tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === 'Lật thẻ xem đáp án')!
      .props.onPress();
  });
const grade = async (label: string) => {
  const b = tree.root.findAllByType(Button).find((x) => x.props.label === label)!;
  await act(async () => {
    await b.props.onPress();
  });
};

it('hides answer and grade buttons until flipped', () => {
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[card('q1')]} /></GestureHandlerRootView>);
  });
  expect(json()).not.toContain('Đáp q1');
  expect(labels()).not.toContain('Chưa thuộc');
  flip();
  for (const old of ['Quên', 'Khó', 'Tốt', 'Dễ']) expect(labels()).not.toContain(old);
  expect(labels()).toEqual(expect.arrayContaining(['Chưa thuộc', 'Thuộc']));
});

it('walks all cards, sends the matching grade, then shows done', async () => {
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[card('q1'), card('q2')]} /></GestureHandlerRootView>);
  });
  expect(json()).toContain('1/2');
  flip();
  await grade('Thuộc');
  expect(mockMutate).toHaveBeenLastCalledWith({ kind: 'question', id: 'q1', grade: 'GOOD' });
  expect(json()).toContain('Hỏi q2');
  expect(labels()).not.toContain('Chưa thuộc');
  flip();
  await grade('Chưa thuộc');
  expect(mockMutate).toHaveBeenLastCalledWith({ kind: 'question', id: 'q2', grade: 'AGAIN' });
  expect(mockMutate).toHaveBeenCalledTimes(2);
  expect(json()).toContain('Xong');
});

it('vuốt chấm được sau khi đã xem đáp án', async () => {
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[card('q1'), card('q2')]} /></GestureHandlerRootView>);
  });
  const swipe = () => tree.root.findByType(SwipeCard);
  expect(swipe().props.enabled).toBe(false);
  flip();
  expect(swipe().props.enabled).toBe(true);
  await act(async () => swipe().props.onSwipe('AGAIN'));
  expect(mockMutate).toHaveBeenLastCalledWith({ kind: 'question', id: 'q1', grade: 'AGAIN' });
});

it('stays on the card when grading fails', async () => {
  mockMutate.mockRejectedValueOnce(new Error('x'));
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[card('q1'), card('q2')]} /></GestureHandlerRootView>);
  });
  flip();
  await grade('Thuộc');
  // Vẫn thẻ q1 (mặt đáp án đang mở), chưa sang q2.
  expect(json()).toContain('Đáp q1');
  expect(json()).not.toContain('q2');
  expect(json()).toContain('1/2');
});

it('shows empty state with a way to Learn tab when no cards', () => {
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[]} /></GestureHandlerRootView>);
  });
  const empty = tree.root.findByType(EmptyState);
  expect(empty.props.action.label).toBe('Về trang Học');
  empty.props.action.onPress();
  expect(mockPush).toHaveBeenCalledWith('/');
});

it('shows a flashcard with its deck title and grades it as a flashcard', async () => {
  const f: ReviewQueueItem = {
    kind: 'flashcard',
    id: 'f1',
    deckId: 'd',
    deckTitle: 'Bộ từ',
    front: 'cat',
    back: 'mèo',
    dueAt: '2026-11-09T00:00:00.000Z',
  };
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[f]} /></GestureHandlerRootView>);
  });
  expect(json()).toContain('Bộ từ');
  expect(json()).toContain('cat');
  flip();
  await grade('Thuộc');
  expect(mockMutate).toHaveBeenLastCalledWith({ kind: 'flashcard', id: 'f1', grade: 'GOOD' });
});

it('thẻ đã bị xoá ở nơi khác: bỏ qua, sang thẻ kế và không tính là đã ôn', async () => {
  mockMutate.mockRejectedValueOnce(new ApiClientError(404, 'NOT_FOUND', 'Không tìm thấy thẻ.'));
  act(() => {
    tree = create(<GestureHandlerRootView><ReviewSession items={[card('q1'), card('q2')]} /></GestureHandlerRootView>);
  });
  flip();
  await grade('Thuộc');
  expect(json()).toContain('Hỏi q2');
  expect(json()).not.toContain('Không tìm thấy thẻ.');
  flip();
  await grade('Thuộc');
  expect(json()).toContain('Bạn đã ôn 1 thẻ.');
});
