import { Image } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ProfileCard } from '../components/profile-card';

const NEW = 'data:image/jpeg;base64,AAAA';
let mockUser: Record<string, unknown>;
const mockUpdate = jest.fn();
jest.mock('../auth-context', () => ({
  useAuth: () => ({ user: mockUser, updateProfile: mockUpdate }),
}));
const mockPick = jest.fn();
jest.mock('@/lib/pick-image', () => ({ pickSquareImage: () => mockPick() }));
jest.mock('@/lib/config', () => ({ config: { environment: 'development', apiUrl: 'https://x' } }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<ProfileCard />);
  });
  return r;
};
const press = (r: ReactTestRenderer, label: string) =>
  act(async () => {
    await r.root
      .findAll((n) => n.props.accessibilityLabel === label && !!n.props.onPress)[0]!
      .props.onPress();
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { displayName: 'Trần Hiếu', email: 'a@b.c', role: 'LEARNER', avatarImage: null };
  mockUpdate.mockResolvedValue(undefined);
});

it('chưa có ảnh: chạm là chọn ảnh ngay rồi lưu', async () => {
  mockPick.mockResolvedValue(NEW);
  const r = render();
  expect(r.root.findAllByType(Image)).toHaveLength(0);
  await press(r, 'Đổi ảnh đại diện');
  expect(mockUpdate).toHaveBeenCalledWith({ avatarImage: NEW });
});

it('bấm huỷ lúc chọn ảnh: không gửi gì', async () => {
  mockPick.mockResolvedValue(null);
  await press(render(), 'Đổi ảnh đại diện');
  expect(mockUpdate).not.toHaveBeenCalled();
});

it('có ảnh: hiện ảnh, bỏ được ảnh', async () => {
  mockUser.avatarImage = NEW;
  const r = render();
  expect(r.root.findAllByType(Image)[0]!.props.source).toEqual({ uri: NEW });
  await press(r, 'Đổi ảnh đại diện');
  expect(mockPick).not.toHaveBeenCalled();
  await press(r, 'Bỏ ảnh');
  expect(mockUpdate).toHaveBeenCalledWith({ avatarImage: null });
});

it('lưu ảnh hỏng thì báo lỗi', async () => {
  mockPick.mockResolvedValue(NEW);
  mockUpdate.mockRejectedValue(new Error('x'));
  const r = render();
  await press(r, 'Đổi ảnh đại diện');
  expect(JSON.stringify(r.toJSON())).toContain('Không đổi được ảnh');
});
