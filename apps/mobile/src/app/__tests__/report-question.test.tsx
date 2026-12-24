import { Redirect, router } from 'expo-router';
import { Alert } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button, ChoiceList, Field } from '@/components/ui';
import ReportScreen from '../report';

const mockMutate = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  Stack: { Screen: () => null },
  Redirect: () => null,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/features/moderation/moderation-api', () => ({
  useReport: () => ({ mutate: mockMutate, isPending: false, isError: false, isSuccess: false }),
}));
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: () => undefined }));
jest.mock('@/components/keyboard-frame', () => ({
  ModalKeyboardFrame: (p: { children: React.ReactNode }) => p.children,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let tree: ReactTestRenderer;
const send = (choice: string, note: string) => {
  act(() => {
    tree = create(<ReportScreen />);
  });
  const list = tree.root.findByType(ChoiceList);
  const option = list.props.options.find((o: { label: string }) => o.label === choice);
  act(() => list.props.onChange(option.value));
  act(() => tree.root.findByType(Field).props.onChangeText(note));
  act(() => tree.root.findByType(Button).props.onPress());
  return mockMutate.mock.calls.at(-1)[0];
};
afterEach(() => act(() => tree.unmount()));

it('báo lỗi câu hỏi: lý do hợp với câu hỏi, gửi kèm nội dung câu', () => {
  mockParams = { type: 'LESSON', id: 'L', question: 'HTML là gì?' };
  expect(send('Đáp án sai', ' B mới đúng ')).toEqual({
    targetType: 'LESSON',
    targetId: 'L',
    reason: 'OTHER',
    detail: 'Câu hỏi: “HTML là gì?”\nĐáp án sai\nB mới đúng',
  });
});

it('đề dài vẫn không vượt giới hạn 1000 ký tự của máy chủ', () => {
  mockParams = { type: 'LESSON', id: 'L', question: 'đ'.repeat(3000) };
  const { detail } = send('Đáp án sai', 'x'.repeat(700));
  expect(detail.length).toBeLessThanOrEqual(1000);
  expect(detail).toContain('x'.repeat(700));
});

it('báo cáo nội dung thường giữ nguyên', () => {
  mockParams = { type: 'COURSE', id: 'C', label: 'Khoá A' };
  expect(send('Spam hoặc quảng cáo', '')).toEqual({
    targetType: 'COURSE',
    targetId: 'C',
    reason: 'SPAM',
    detail: undefined,
  });
});

it('gửi xong hiện popup, bấm "Xong" là về màn trước', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockParams = { type: 'LESSON', id: 'L', question: 'HTML là gì?' };
  send('Đáp án sai', '');
  expect(alert).not.toHaveBeenCalled();
  mockMutate.mock.calls.at(-1)[1].onSuccess();
  const [title, , buttons] = alert.mock.calls[0]!;
  expect(title).toBe('Đã gửi báo cáo');
  expect(router.back).not.toHaveBeenCalled();
  buttons![0]!.onPress!();
  expect(router.back).toHaveBeenCalledTimes(1);
});

it('mở bằng link thiếu nội dung cần báo cáo: về trang chính, không hiện chữ "undefined"', () => {
  mockParams = {};
  act(() => {
    tree = create(<ReportScreen />);
  });
  expect(tree.root.findAllByType(Redirect)).toHaveLength(1);
  expect(tree.root.findAllByType(ChoiceList)).toHaveLength(0);
});
