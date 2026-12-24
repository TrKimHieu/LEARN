import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Field, Sheet } from '@/components/ui';
import { SaveSheet } from '../components/save-sheet';

const mockConfirm = jest.fn();
jest.mock('@/lib/use-unsaved', () => ({ confirmDiscard: () => mockConfirm() }));
jest.mock('../study-api', () => ({
  findBookmark: () => ({ id: 'b1', note: 'cũ' }),
  useBookmarks: () => ({ data: { bookmarks: [] } }),
  useSaveBookmark: () => ({ mutate: jest.fn(), isPending: false, error: null }),
  useRemoveBookmark: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

let tree: ReactTestRenderer;
const onClose = jest.fn();
const close = () => act(async () => tree.root.findByType(Sheet).props.onClose());
beforeEach(() => {
  jest.clearAllMocks();
  act(() => {
    tree = create(<SaveSheet target={{ lessonId: 'l1' }} onClose={onClose} />);
  });
});
afterEach(() => act(() => tree.unmount()));

it('chưa sửa ghi chú: đóng luôn, không hỏi', async () => {
  await close();
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('đang gõ ghi chú mà chạm ra ngoài: hỏi trước, chọn ở lại thì chữ còn nguyên', async () => {
  act(() => tree.root.findByType(Field).props.onChangeText('ghi chú dài'));
  mockConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await close();
  expect(onClose).not.toHaveBeenCalled();
  expect(tree.root.findByType(Field).props.value).toBe('ghi chú dài');
  await close();
  expect(onClose).toHaveBeenCalledTimes(1);
});
