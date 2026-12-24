import { isPinned } from '@/test/pinned';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import DraftsScreen from '../flashcards-drafts';

const mockAccept = jest.fn();
const mockRemove = jest.fn();
const mockReplace = jest.fn();
const mockConfirm = jest.fn();
const mockPatch = jest.fn(async () => undefined);
const mockRemoveAsync = jest.fn(async () => undefined);
let mockError: Error | null = null;
let mockParams: Record<string, string> = {};
let mockDrafts = [
  { id: 'd1', courseId: 'c1', front: 'cat', back: 'mèo' },
  { id: 'd2', courseId: 'c1', front: 'dog', back: 'chó' },
];
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useCourseOptions: () => ({ data: { courses: [{ id: 'c1', title: 'Sinh học' }] } }),
  useDrafts: () => ({ data: { drafts: mockDrafts }, error: mockError, refetch: jest.fn() }),
  useDecks: () => ({ data: { decks: [{ id: 'k1', title: 'Từ vựng' }] } }),
  useAcceptDrafts: () => ({ mutateAsync: mockAccept, isPending: false }),
  usePatchDraft: () => ({ mutateAsync: mockPatch, isPending: false }),
  useDeleteDraft: () => ({ mutate: mockRemove, mutateAsync: mockRemoveAsync, isPending: false }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: (...a: unknown[]) => mockReplace(...a) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/lib/dialog', () => ({ confirmAction: (...a: unknown[]) => mockConfirm(...a) }));
jest.mock('@/features/feedback/feedback-prompt', () => ({ FeedbackPrompt: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

let r: ReactTestRenderer;
const open = () =>
  act(() => {
    r = create(<DraftsScreen />);
  });
const press = (label: string) =>
  act(async () => {
    r.root
      .findAll(
        (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
      )[0]!
      .props.onPress();
  });
beforeEach(() => {
  jest.clearAllMocks();
  mockAccept.mockResolvedValue({ deckId: 'k1' });
  mockConfirm.mockResolvedValue(false);
  mockError = null;
  mockParams = {};
});
afterEach(() => act(() => r.unmount()));

it('bỏ chọn một thẻ, chọn bộ có sẵn rồi thêm', async () => {
  open();
  await press('Chọn thẻ cat');
  await press('Thêm vào Bộ mới: Sinh học. Đổi');
  await press('Từ vựng');
  await press('Thêm 1 thẻ');
  expect(mockAccept).toHaveBeenCalledWith({ draftIds: ['d2'], deckId: 'k1' });
});

it('bộ mới lấy sẵn tên bài vừa tạo, không phải gõ', async () => {
  mockParams = { title: 'Tế bào' };
  open();
  expect(isPinned(r, 'Thêm vào Bộ mới: Tế bào. Đổi')).toBe(true);
  await press('Thêm 2 thẻ');
  expect(mockAccept).toHaveBeenCalledWith({ draftIds: ['d1', 'd2'], newDeckTitle: 'Tế bào' });
  expect(mockConfirm).not.toHaveBeenCalled();
});

it('thẻ bỏ chọn: hỏi xoá luôn để khỏi chờ duyệt mãi; chọn giữ thì giữ', async () => {
  open();
  await press('Chọn thẻ cat');
  await press('Thêm 1 thẻ');
  expect(mockRemoveAsync).not.toHaveBeenCalled();
  mockConfirm.mockResolvedValue(true);
  await press('Thêm 1 thẻ');
  expect(mockRemoveAsync).toHaveBeenCalledWith('d1');
  expect(mockReplace).toHaveBeenCalledTimes(2);
});

it('làm mới lỗi thì vẫn giữ thẻ đang duyệt trên màn', () => {
  mockError = new Error('mạng');
  open();
  expect(isPinned(r, 'Thêm 2 thẻ')).toBe(true);
});

it('sửa, xoá, báo cáo nằm trong bảng ⋯ của từng thẻ', async () => {
  open();
  await press('Tuỳ chọn thẻ cat');
  await press('Xoá thẻ');
  expect(mockConfirm).toHaveBeenCalled();
  expect(mockRemove).not.toHaveBeenCalled();
  mockConfirm.mockResolvedValue(true);
  await press('Xoá thẻ');
  expect(mockRemove).toHaveBeenCalledWith('d1', expect.anything());
});

it('hết thẻ: có nút đi tạo thẻ', async () => {
  const keep = mockDrafts;
  mockDrafts = [];
  open();
  await press('Tạo thẻ bằng AI');
  expect(mockReplace).toHaveBeenCalledWith('/flashcards-generate');
  mockDrafts = keep;
});

it('nút thêm thẻ ghim dưới đáy, không phải cuộn hết danh sách', () => {
  open();
  const label = r.root.findAll((n) => /^Thêm \d+ thẻ/.test(String(n.props.accessibilityLabel)))[0]!
    .props.accessibilityLabel as string;
  expect(isPinned(r, label)).toBe(true);
});

it('sửa thẻ trong bảng riêng, danh sách phía sau không xô lệch', async () => {
  open();
  await press('Tuỳ chọn thẻ cat');
  await press('Chỉnh sửa');
  const front = r.root.findAll((n) => n.props.label === 'Mặt trước' && n.props.onChangeText)[0]!;
  act(() => front.props.onChangeText('kitten'));
  expect(
    r.root.findAll((n) => n.props.accessibilityLabel === 'Chọn thẻ cat').length,
  ).toBeGreaterThan(0);
  expect(JSON.stringify(r.root.findAll((n) => n.props.title === 'Sửa thẻ').length)).not.toBe('0');
  await press('Lưu thẻ');
  expect(mockPatch).toHaveBeenCalledWith({ id: 'd1', front: 'kitten', back: 'mèo' });
});

it('chỉ muốn vài thẻ: bỏ chọn tất cả rồi chọn lại, khỏi bỏ từng thẻ', async () => {
  open();
  await press('Bỏ chọn tất cả');
  await press('Chọn thẻ dog');
  await press('Thêm 1 thẻ');
  expect(mockAccept).toHaveBeenCalledWith(expect.objectContaining({ draftIds: ['d2'] }));
  await press('Chọn tất cả');
  expect(isPinned(r, 'Thêm 2 thẻ')).toBe(true);
});
