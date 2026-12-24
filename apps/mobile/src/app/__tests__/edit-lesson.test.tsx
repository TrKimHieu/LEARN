import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button, Field } from '@/components/ui';
import EditLessonScreen from '../course/[courseId]/lesson/[lessonId]/edit';

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({ courseId: 'c', lessonId: 'l' }),
}));
const mockLesson = { title: 'Bài một', summary: null, contentMd: 'Nội dung đủ dài để lưu' };
jest.mock('@/features/learning/learning-api', () => ({
  useLesson: () => ({ data: mockLesson, isLoading: false }),
  usePatchLesson: () => ({ mutateAsync: jest.fn(), isPending: false, isError: false }),
}));
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: () => undefined }));
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it('xoá trắng nội dung: báo ngay ở ô và khoá nút lưu', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<EditLessonScreen />);
  });
  const content = () => r.root.findAllByType(Field).find((f) => f.props.label === 'Nội dung')!;
  expect(r.root.findByType(Button).props.disabled).toBe(false);
  act(() => content().props.onChangeText('  '));
  expect(content().props.error).toContain('ít nhất 10 ký tự');
  expect(r.root.findByType(Button).props.disabled).toBe(true);
  act(() => r.unmount());
});
