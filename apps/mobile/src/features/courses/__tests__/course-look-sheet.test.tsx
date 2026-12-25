import { TextInput } from 'react-native';
import { Sheet } from '@/components/ui';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CourseLookSheet } from '../components/course-look-sheet';

const mockMutate = jest.fn();
jest.mock('../courses-api', () => ({
  useUpdateCourse: () => ({
    mutate: (...a: unknown[]) => mockMutate(...a),
    isPending: false,
    error: null,
  }),
}));
const mockConfirm = jest.fn();
jest.mock('@/lib/use-unsaved', () => ({ confirmDiscard: () => mockConfirm() }));
const mockPick = jest.fn();
jest.mock('@/lib/pick-image', () => ({ pickSquareImage: () => mockPick() }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const course = { id: 'c1', title: 'Lập trình TypeScript', code: null, coverImage: null };
const NEW = 'data:image/jpeg;base64,AAAA';
const onClose = jest.fn();
function render(over = {}): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<CourseLookSheet open onClose={onClose} course={{ ...course, ...over }} />);
  });
  return r;
}
const has = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onPress).length > 0;
const press = (r: ReactTestRenderer, label: string) =>
  act(async () => {
    await r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress();
  });

beforeEach(() => jest.clearAllMocks());

it('chưa đặt: ô trống, gợi ý là tên tự rút', () => {
  const input = render().root.findByType(TextInput);
  expect(input.props.value).toBe('');
  expect(input.props.placeholder).toBe('LTT');
});

it('đổi tên viết tắt và ảnh rồi Lưu: chỉ gửi khi bấm Lưu, xong thì đóng', async () => {
  mockPick.mockResolvedValue(NEW);
  const r = render();
  act(() => r.root.findByType(TextInput).props.onChangeText('TS'));
  await press(r, 'Chọn ảnh');
  expect(mockMutate).not.toHaveBeenCalled();
  await press(r, 'Lưu');
  expect(mockMutate.mock.calls[0][0]).toEqual({ code: 'TS', coverImage: NEW });
  mockMutate.mock.calls[0][1].onSuccess();
  expect(onClose).toHaveBeenCalled();
});

it('huỷ chọn ảnh thì giữ ảnh cũ; Bỏ ảnh thì về mặc định', async () => {
  mockPick.mockResolvedValue(null);
  const r = render({ code: 'TS', coverImage: NEW });
  await press(r, 'Đổi ảnh');
  expect(has(r, 'Bỏ ảnh')).toBe(true);
  await press(r, 'Bỏ ảnh');
  expect(has(r, 'Bỏ ảnh')).toBe(false);
  await press(r, 'Lưu');
  expect(mockMutate.mock.calls[0][0]).toEqual({ code: 'TS', coverImage: null });
});

it('ảnh đọc lỗi: báo lỗi, không mất tên đang gõ', async () => {
  mockPick.mockRejectedValue(new Error('x'));
  const r = render();
  act(() => r.root.findByType(TextInput).props.onChangeText('TS'));
  await press(r, 'Chọn ảnh');
  expect(
    JSON.stringify(
      r.root.findAll((n) => typeof n.props.children === 'string').map((n) => n.props.children),
    ),
  ).toContain('Không đọc được ảnh này');
  expect(r.root.findByType(TextInput).props.value).toBe('TS');
});

it('đang sửa dở mà chạm ra ngoài: hỏi trước; chưa sửa gì thì đóng luôn', async () => {
  const r = render();
  const close = () => act(async () => r.root.findByType(Sheet).props.onClose());
  await close();
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
  mockPick.mockResolvedValue(NEW);
  await press(r, 'Chọn ảnh');
  mockConfirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await close();
  expect(onClose).toHaveBeenCalledTimes(1);
  await close();
  expect(onClose).toHaveBeenCalledTimes(2);
});
