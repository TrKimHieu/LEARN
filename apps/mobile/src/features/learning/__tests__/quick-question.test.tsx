import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from '@/components/ui';
import type { Question } from '@/features/exercises/answers';
import { isPinned } from '@/test/pinned';
import { QuickQuestion } from '../components/quick-question';

const mockCheck = jest.fn();
let mockPending = false;
let mockChange: ((a: unknown) => void) | null = null;
jest.mock('@/features/exercises/exercises-api', () => ({
  useCheckAnswer: () => ({
    mutateAsync: (...a: unknown[]) => mockCheck(...a),
    isPending: mockPending,
  }),
}));
jest.mock('@/features/exercises/components/question-stage', () => ({
  QuestionStage: (p: { onChange: (a: unknown) => void }) => {
    mockChange = p.onChange;
    return null;
  },
}));
jest.mock('@/features/study/components/question-actions', () => ({ QuestionActions: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const question = { id: 'q1', type: 'TRUE_FALSE', prompt: 'P', options: [] } as unknown as Question;
let tree: ReactTestRenderer;
const labels = () => tree.root.findAllByType(Button).map((b) => b.props.label);
const press = async (label: string) => {
  const b = tree.root.findAllByType(Button).find((n) => n.props.label === label)!;
  await act(async () => {
    await b.props.onPress();
  });
};
const texts = () =>
  tree.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children)
    .join('|');

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(() => tree.unmount()));

it('can be skipped without answering', async () => {
  const onDone = jest.fn();
  act(() => {
    tree = create(
      <QuickQuestion
        lessonId="L"
        exerciseId="E"
        question={question}
        onBack={jest.fn()}
        onDone={onDone}
      />,
    );
  });
  await press('Bỏ qua');
  expect(onDone).toHaveBeenCalled();
  expect(mockCheck).not.toHaveBeenCalled();
});

it('checks the answer, shows the correct answer when wrong, then continues', async () => {
  const onDone = jest.fn();
  mockCheck.mockResolvedValue({
    questionId: 'q1',
    isCorrect: false,
    correctAnswer: { value: true },
    explanation: 'Vì thế.',
  });
  act(() => {
    tree = create(
      <QuickQuestion
        lessonId="L"
        exerciseId="E"
        question={question}
        onBack={jest.fn()}
        onDone={onDone}
      />,
    );
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: false }));
  await press('Kiểm tra');
  expect(mockCheck).toHaveBeenCalledWith({
    exerciseId: 'E',
    answer: { type: 'TRUE_FALSE', questionId: 'q1', value: false },
  });
  expect(texts()).toContain('Đáp án: Đúng');
  expect(texts()).toContain('Vì thế.');
  expect(labels()).toEqual(['Tiếp']);
  await press('Tiếp');
  expect(onDone).toHaveBeenCalled();
});

it('nút Kiểm tra, rồi nút Tiếp cùng bảng kết quả, luôn ghim dưới đáy', async () => {
  mockCheck.mockResolvedValue({
    questionId: 'q1',
    isCorrect: true,
    correctAnswer: { value: true },
    explanation: null,
  });
  act(() => {
    tree = create(
      <QuickQuestion
        lessonId="L"
        exerciseId="E"
        question={question}
        onBack={jest.fn()}
        onDone={jest.fn()}
      />,
    );
  });
  for (const label of ['Bước trước', 'Bỏ qua', 'Kiểm tra'])
    expect(isPinned(tree, label)).toBe(true);
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  await press('Kiểm tra');
  expect(isPinned(tree, 'Tiếp')).toBe(true);
});

it('đang chấm thì không đổi được đáp án', () => {
  mockPending = true;
  act(() => {
    tree = create(
      <QuickQuestion
        lessonId="L"
        exerciseId="E"
        question={question}
        onBack={jest.fn()}
        onDone={jest.fn()}
      />,
    );
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  mockPending = false;
  const check = tree.root.findAllByType(Button).find((n) => n.props.label === 'Kiểm tra')!;
  expect(check.props.disabled).toBe(true);
});
