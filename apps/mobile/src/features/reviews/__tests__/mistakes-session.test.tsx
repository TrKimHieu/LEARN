import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from '@/components/ui';
import { ApiClientError } from '@/lib/api-client';
import { MistakesSession } from '../components/mistakes-session';

const mockPractice = jest.fn();
let mockPending = false;
let mockChange: ((a: unknown) => void) | null = null;
jest.mock('expo-crypto', () => ({ randomUUID: () => 'k' }));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { back: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a) },
}));
jest.mock('@/features/study/components/question-actions', () => ({ QuestionActions: () => null }));
jest.mock('@/features/study/study-api', () => ({ useTermHints: () => undefined }));
jest.mock('../mistakes-api', () => ({
  usePracticeMistake: () => ({
    mutateAsync: (...a: unknown[]) => mockPractice(...a),
    isPending: mockPending,
  }),
}));
jest.mock('@/features/exercises/components/question-stage', () => ({
  QuestionStage: (p: { onChange: (a: unknown) => void }) => {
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

const item = (id: string) => ({
  question: { id, type: 'TRUE_FALSE', prompt: id, options: [] },
  exerciseId: 'E',
  lessonId: 'L',
  lessonTitle: 'Bài',
  courseId: 'C',
  courseTitle: 'Khoá',
  wrongCount: 2,
  correctStreak: 1,
  lastWrongAt: '2026-12-01',
});

let tree: ReactTestRenderer;
const press = async (label: string) => {
  const b = tree.root.findAllByType(Button).find((n) => n.props.label === label)!;
  await act(async () => {
    await b.props.onPress();
  });
};

it('luyện từng câu, báo "Đã khép" khi server khép, cuối phiên tổng kết', async () => {
  mockPractice
    .mockResolvedValueOnce({
      questionId: 'q1',
      isCorrect: true,
      correctAnswer: null,
      explanation: null,
      resolved: true,
      correctStreak: 2,
    })
    .mockResolvedValueOnce({
      questionId: 'q2',
      isCorrect: false,
      correctAnswer: { value: true },
      explanation: null,
      resolved: false,
      correctStreak: 0,
    });
  act(() => {
    tree = create(<MistakesSession items={[item('q1'), item('q2')] as never} />);
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  await press('Kiểm tra');
  expect(mockPractice).toHaveBeenLastCalledWith(
    expect.objectContaining({
      questionId: 'q1',
      body: { answer: { type: 'TRUE_FALSE', questionId: 'q1', value: true } },
    }),
  );
  expect(JSON.stringify(tree.toJSON())).toContain('Đã xong');
  await press('Tiếp');
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q2', value: false }));
  await press('Kiểm tra');
  await press('Hiểu rồi');
  expect(JSON.stringify(tree.toJSON())).toContain('Đã luyện 2 câu · xong 1 câu');
});

it('lỗi mạng rồi đổi đáp án: gửi lại với khoá mới', async () => {
  let n = 0;
  jest.requireMock('expo-crypto').randomUUID = () => `k${++n}`;
  mockPractice.mockReset().mockRejectedValueOnce(new Error('net')).mockResolvedValueOnce({
    questionId: 'q1',
    isCorrect: true,
    correctAnswer: null,
    explanation: null,
    resolved: false,
    correctStreak: 1,
  });
  act(() => {
    tree = create(<MistakesSession items={[item('q1')] as never} />);
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  await press('Kiểm tra');
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: false }));
  await press('Kiểm tra');
  const keys = mockPractice.mock.calls.map((c) => (c[0] as { key: string }).key);
  expect(keys[0]).not.toBe(keys[1]);
});

it('Ôn ngay: hết lỗi sai thì nút "Tiếp tục ôn" sang phần kế', () => {
  act(() => {
    tree = create(<MistakesSession items={[]} next={{ pathname: '/review', params: {} }} />);
  });
  const btn = tree.root.find(
    (n) => n.props.accessibilityLabel === 'Tiếp tục ôn' && typeof n.props.onPress === 'function',
  );
  act(() => btn.props.onPress());
  expect(mockReplace).toHaveBeenCalledWith({ pathname: '/review', params: {} });
});

it('đang chấm thì không đổi được đáp án', () => {
  mockPending = true;
  act(() => {
    tree = create(<MistakesSession items={[item('q1')] as never} />);
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  mockPending = false;
  const check = tree.root.findAllByType(Button).find((n) => n.props.label === 'Kiểm tra')!;
  expect(check.props.disabled).toBe(true);
});

it('câu không còn trong kho lỗi sai: bỏ qua, sang câu kế', async () => {
  mockPractice
    .mockReset()
    .mockRejectedValueOnce(new ApiClientError(404, 'NOT_FOUND', 'Không có câu này.'));
  act(() => {
    tree = create(<MistakesSession items={[item('q1'), item('q2')] as never} />);
  });
  act(() => mockChange!({ type: 'TRUE_FALSE', questionId: 'q1', value: true }));
  await press('Kiểm tra');
  expect(JSON.stringify(tree.toJSON())).toContain('2/2');
  expect(JSON.stringify(tree.toJSON())).not.toContain('Không có câu này.');
});
