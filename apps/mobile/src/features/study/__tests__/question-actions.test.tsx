import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { IconButton } from '@/components/ui';
import type { Question } from '@/features/exercises/answers';
import { QuestionActions } from '../components/question-actions';

const mockSave = jest.fn();
const mockRemove = jest.fn();
const mockPush = jest.fn();
let mockSaved: { id: string; note: string | null } | undefined;
let mockSaving = false;
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/lib/feedback', () => ({ playFeedback: jest.fn() }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
let mockSheet: unknown;
jest.mock('../components/save-sheet', () => ({
  SaveSheet: (p: { target: unknown }) => {
    mockSheet = p.target;
    return null;
  },
}));
jest.mock('../study-api', () => ({
  useBookmarks: () => ({ data: { bookmarks: [] } }),
  findBookmark: () => mockSaved,
  useSaveBookmark: () => ({ mutate: mockSave, isPending: mockSaving }),
  useRemoveBookmark: () => ({ mutate: mockRemove, isPending: false }),
}));

const question = {
  id: 'q1',
  type: 'TRUE_FALSE',
  prompt: 'HTML là gì?',
  options: [],
} as unknown as Question;
const onError = jest.fn();
let tree: ReactTestRenderer;
const render = () =>
  act(() => {
    tree = create(<QuestionActions lessonId="L" question={question} onError={onError} />);
  });
const button = (label: string) =>
  tree.root.findAllByType(IconButton).find((b) => b.props.label === label)!;

beforeEach(() => {
  jest.clearAllMocks();
  mockSaved = undefined;
  mockSaving = false;
});
afterEach(() => act(() => tree.unmount()));

it('một chạm là lưu câu, không mở bảng; lỗi thì báo ra ngoài', () => {
  render();
  act(() => button('Lưu câu này').props.onPress());
  expect(mockSave).toHaveBeenCalledWith({ lessonId: 'L', questionId: 'q1' }, expect.anything());
  expect(mockSheet).toBeNull();
  act(() => mockSave.mock.calls[0][1].onError(new Error('x')));
  expect(onError).toHaveBeenLastCalledWith(expect.any(String));
});

it('đang gửi thì icon đã tô đặc và bấm thêm không gửi lần nữa', () => {
  mockSaving = true;
  render();
  const b = button('Bỏ lưu câu này');
  expect(b.props.filled).toBe(true);
  act(() => b.props.onPress());
  expect(mockSave).not.toHaveBeenCalled();
  expect(mockRemove).not.toHaveBeenCalled();
});

it('đã lưu thì bấm lại là bỏ; có ghi chú thì mở bảng để khỏi mất ghi chú', () => {
  mockSaved = { id: 'b1', note: null };
  render();
  act(() => button('Bỏ lưu câu này').props.onPress());
  expect(mockRemove).toHaveBeenCalledWith('b1', expect.anything());
  act(() => tree.unmount());

  mockRemove.mockClear();
  mockSaved = { id: 'b1', note: 'xem lại' };
  render();
  act(() => button('Bỏ lưu câu này').props.onPress());
  expect(mockRemove).not.toHaveBeenCalled();
  expect(mockSheet).toEqual({ lessonId: 'L', questionId: 'q1' });
});

it('báo lỗi mở màn báo cáo của bài, kèm nội dung câu', () => {
  render();
  act(() => button('Báo lỗi câu này').props.onPress());
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/report',
    params: { type: 'LESSON', id: 'L', question: 'HTML là gì?' },
  });
});
