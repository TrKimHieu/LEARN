import { Share } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SharePanel } from '../share-panel';

const URL = 'https://x.test/share/t';
const m = () => ({ mutate: jest.fn(), isPending: false, error: null });
let mockLink: { data?: { link: { url: string } | null }; refetch: jest.Mock };
const mockCreate = jest.fn();
const mockRevoke = jest.fn();
const mockNearby = {
  available: true,
  state: 'off',
  error: null,
  toggle: jest.fn(),
  stop: jest.fn(),
};
let mockEnsure: () => Promise<string>;
jest.mock('../sharing-api', () => ({
  useCourseMembers: () => ({ data: { members: [] } }),
  useShareLink: () => mockLink,
  useRemoveMember: () => m(),
  useCreateShareLink: () => ({ ...m(), mutateAsync: mockCreate }),
  useRevokeShareLink: () => ({ ...m(), mutate: mockRevoke }),
}));
jest.mock('../nearby-share', () => ({
  useNearbySend: (_: string | null, ensure: () => Promise<string>) => {
    mockEnsure = ensure;
    return mockNearby;
  },
}));
jest.mock('../nfc-share', () => ({
  useNfcWrite: () => ({ available: false, state: 'idle', error: null, toggle: jest.fn() }),
}));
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
    r = create(<SharePanel courseId="c1" courseTitle="Sinh" />);
  });
  return r;
};
const json = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());
const press = (r: ReactTestRenderer, label: string) =>
  act(async () =>
    r.root
      .findAll((n) => n.props.accessibilityLabel === label && n.props.onPress)[0]!
      .props.onPress(),
  );
let share: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  mockLink = { data: { link: null }, refetch: jest.fn() };
  mockCreate.mockResolvedValue({ link: { url: URL } });
});

it('chưa có link: các cách chia sẻ hiện sẵn; mở màn không tự tạo link', () => {
  const r = render();
  expect(json(r)).toContain('Gửi link');
  expect(json(r)).toContain('Ở gần');
  expect(json(r)).not.toContain('Tắt link');
  expect(mockCreate).not.toHaveBeenCalled();
});

it('một chạm Gửi link: tự tạo link rồi mở bảng chia sẻ', async () => {
  await press(render(), 'Gửi link');
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(URL) });
});

it('đã có link: dùng lại, không tạo link mới làm hỏng link cũ', async () => {
  mockLink.data = { link: { url: URL } };
  const r = render();
  await press(r, 'Gửi link');
  expect(mockCreate).not.toHaveBeenCalled();
  expect(json(r)).toContain('Tạo link mới');
  await press(r, 'Tắt link');
  expect(mockNearby.stop).toHaveBeenCalled();
  expect(mockRevoke).toHaveBeenCalled();
});

it('chưa tải xong trạng thái link: hỏi máy chủ trước, không tạo đè', async () => {
  mockLink = { data: undefined, refetch: jest.fn(async () => ({ data: { link: { url: URL } } })) };
  render();
  await expect(mockEnsure()).resolves.toBe(URL);
  expect(mockCreate).not.toHaveBeenCalled();
});
