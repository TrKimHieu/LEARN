import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { ExerciseRead } from '@/contracts';
import { Button } from '@/components/ui';
import { QuickSession } from '../components/quick-session';

const mockCheck = jest.fn();
const mockSubmit = jest.fn();
const mockMark = jest.fn(async () => undefined);
let mockPending = false;
let mockValue: unknown;
let mockChange: ((a: unknown) => void) | null = null;

jest.mock('expo-crypto', () => ({ randomUUID: () => 'session-key' }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { back: jest.fn() } }));
const mockFeedback = jest.fn();
jest.mock('@/lib/feedback', () => ({
  warmSounds: () => undefined,
  playFeedback: (k: string) => mockFeedback(k),
}));
const mockGuard = jest.fn();
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: (on: boolean) => mockGuard(on) }));
jest.mock('@/features/study/components/question-actions', () => ({ QuestionActions: () => null }));
jest.mock('@/features/study/study-api', () => ({ useTermHints: () => undefined }));
jest.mock('../exercises-api', () => ({
  useCheckAnswer: () => ({
    mutateAsync: (...a: unknown[]) => mockCheck(...a),
    isPending: mockPending,
  }),
  useSubmitExercise: (_c: string, _l: string, key: string) => ({
    mutateAsync: (input: unknown) => mockSubmit(input, key),
  }),
}));
jest.mock('../components/question-stage', () => ({
  QuestionStage: (p: { value: unknown; onChange: (a: unknown) => void }) => {
    mockValue = p.value;
    mockChange = p.onChange;
    return null;
  },
}));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));
jest.mock('@/lib/today-store', () => ({
  markTodayDone: (...a: unknown[]) => mockMark(...(a as [])),
}));
jest.mock('@/features/offline/offline-provider', () => ({ useOffline: () => ({ kv: null }) }));

const tf = (id: string) => ({ id, type: 'TRUE_FALSE', prompt: id, options: [] });
const data = {
  id: 'EX',
  title: 'Bài tập',
  passScore: 70,
  exercises: [],
  questions: [tf('q1'), tf('q2')],
} as unknown as ExerciseRead;

let tree: ReactTestRenderer;
const press = async (label: string) => {
  const b = tree.root.findAllByType(Button).find((n) => n.props.label === label)!;
  await act(async () => {
    await b.props.onPress();
  });
};
const answer = (questionId: string, value: boolean) =>
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId, value }));

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(() => tree.unmount()));

it('checks each answer, requeues a wrong one once, and submits the first answers with one session key', async () => {
  const onFinished = jest.fn();
  mockCheck
    .mockResolvedValueOnce({
      questionId: 'q1',
      isCorrect: false,
      correctAnswer: { value: true },
      explanation: null,
    })
    .mockResolvedValueOnce({
      questionId: 'q2',
      isCorrect: true,
      correctAnswer: null,
      explanation: null,
    })
    .mockResolvedValueOnce({
      questionId: 'q1',
      isCorrect: true,
      correctAnswer: null,
      explanation: null,
    });
  mockSubmit.mockResolvedValue({ score: 50, passed: false });
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={data} onFinished={onFinished} />);
  });

  answer('q1', false);
  // Chưa chấm câu nào thì rời màn thoải mái; chấm rồi thì phải hỏi.
  expect(mockGuard).toHaveBeenLastCalledWith(false);
  await press('Kiểm tra');
  expect(mockGuard).toHaveBeenLastCalledWith(true);
  expect(mockCheck).toHaveBeenLastCalledWith({
    exerciseId: 'EX',
    answer: { type: 'TRUE_FALSE', questionId: 'q1', value: false },
  });
  await press('Hiểu rồi');

  answer('q2', true);
  await press('Kiểm tra');
  await press('Tiếp');

  answer('q1', true); // requeued question comes back
  await press('Kiểm tra');
  await press('Tiếp');

  expect(mockSubmit).toHaveBeenCalledTimes(1);
  const [input, key] = mockSubmit.mock.calls[0]!;
  expect(key).toBe('session-key');
  expect(input.exerciseId).toBe('EX');
  expect(input.answers).toEqual([
    { type: 'TRUE_FALSE', questionId: 'q1', value: false },
    { type: 'TRUE_FALSE', questionId: 'q2', value: true },
  ]);
  expect(mockMark).toHaveBeenCalledWith(null, 'exercise:EX');
  expect(onFinished).toHaveBeenCalledWith(
    { score: 50, passed: false },
    expect.any(Object),
    expect.objectContaining({ bestStreak: 2 }),
  );
});

it('phản hồi sau khi kiểm tra: tông sai, đáp án, trích nguồn kèm trang', async () => {
  mockCheck.mockResolvedValueOnce({
    questionId: 'q1',
    isCorrect: false,
    correctAnswer: { value: true },
    explanation: 'Vì vậy.',
    source: { chunkId: 'k', page: 12, quote: 'Lục lạp là nơi quang hợp.' },
  });
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={data} onFinished={jest.fn()} />);
  });
  answer('q1', false);
  await press('Kiểm tra');
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('Nguồn · trang 12');
  expect(text).not.toContain('Làm kiểu kiểm tra');
  expect(text).toContain('Lục lạp là nơi quang hợp.');
  expect(
    tree.root.findAll((n) => n.props.accessibilityLabel === 'Chưa đúng').length,
  ).toBeGreaterThan(0);
});

it('đúng: tông đúng, không có nguồn thì không hiện khung nguồn', async () => {
  mockCheck.mockResolvedValueOnce({
    questionId: 'q1',
    isCorrect: true,
    correctAnswer: null,
    explanation: null,
    source: null,
  });
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={data} onFinished={jest.fn()} />);
  });
  answer('q1', true);
  await press('Kiểm tra');
  expect(JSON.stringify(tree.toJSON())).not.toContain('Nguồn');
  expect(
    tree.root.findAll((n) => n.props.accessibilityLabel === 'Chính xác').length,
  ).toBeGreaterThan(0);
});

it('chấm xong: rung và phát tiếng theo kết quả, chuỗi 3 câu đúng được ăn mừng riêng', async () => {
  const three = { ...data, questions: [tf('q1'), tf('q2'), tf('q3')] } as unknown as ExerciseRead;
  mockCheck.mockResolvedValue({ questionId: 'q', isCorrect: true, correctAnswer: null });
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={three} onFinished={jest.fn()} />);
  });
  for (const id of ['q1', 'q2', 'q3']) {
    answer(id, true);
    await press('Kiểm tra');
    if (id !== 'q3') await press('Tiếp');
  }
  expect(mockFeedback.mock.calls.flat()).toEqual(['correct', 'correct', 'streak']);
  expect(JSON.stringify(tree.toJSON())).toContain('3 câu đúng liên tiếp!');
});

it('đang chấm thì không đổi được đáp án', () => {
  mockPending = true;
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={data} onFinished={jest.fn()} />);
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  mockPending = false;
  const check = tree.root.findAllByType(Button).find((n) => n.props.label === 'Kiểm tra')!;
  expect(check.props.disabled).toBe(true);
});

it('đã chấm rồi thì chữ đọc chính tả tới muộn không đổi được đáp án', async () => {
  mockCheck.mockResolvedValue({ questionId: 'q1', isCorrect: true, correctAnswer: null });
  act(() => {
    tree = create(<QuickSession courseId="C" lessonId="L" data={data} onFinished={jest.fn()} />);
  });
  answer('q1', true);
  await press('Kiểm tra');
  answer('q1', false);
  expect(mockValue).toMatchObject({ value: true });
});
