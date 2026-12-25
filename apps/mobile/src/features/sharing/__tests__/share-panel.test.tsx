import { Share } from 'react-native';
import { Button } from '@/components/ui';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SharePanel, useShareLinkSender } from '../share-panel';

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
const mockConfirm = jest.fn();
let mockMembers: unknown[] = [];
let mockNfcState = 'idle';
jest.mock('@/lib/dialog', () => ({ confirmAction: (o: unknown) => mockConfirm(o) }));
jest.mock('../sharing-api', () => ({
  useCourseMembers: () => ({ data: { members: mockMembers } }),
  useShareLink: () => mockLink,
  useRemoveMember: () => m(),
  useCreateShareLink: () => ({ ...m(), mutateAsync: mockCreate }),
  useRevokeShareLink: () => ({ ...m(), mutate: mockRevoke }),
}));
const mockBlock = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/features/moderation/moderation-api', () => ({
  useBlockUser: () => ({ ...m(), mutate: mockBlock }),
}));
jest.mock('../nearby-share', () => ({
  useNearbySend: (_: string | null, ensure: () => Promise<string>) => {
    mockEnsure = ensure;
    return mockNearby;
  },
}));
jest.mock('../nfc-share', () => ({
  useNfcWrite: () => ({ available: false, state: mockNfcState, error: null, toggle: jest.fn() }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

// Như màn khoá học: nút Gửi link ghim ở đáy, nằm ngoài bảng.
function Harness() {
  const share = useShareLinkSender('c1', 'Tạo', true);
  return (
    <>
      <SharePanel courseId="c1" share={share} />
      <Button label="Gửi link" onPress={share.send} />
    </>
  );
}
const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<Harness />);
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
  mockMembers = [];
  mockNfcState = 'idle';
  share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  mockLink = { data: { link: null }, refetch: jest.fn() };
  mockCreate.mockResolvedValue({ link: { url: URL } });
});

it('chưa có link: mở màn không tự tạo link', () => {
  const r = render();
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
  mockConfirm.mockResolvedValueOnce(false);
  await press(r, 'Tắt link');
  expect(mockRevoke).not.toHaveBeenCalled(); // hỏi lại trước, bấm nhầm không làm hỏng link đã gửi
  mockConfirm.mockResolvedValueOnce(true);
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

it('chưa ai vào học: không nói "chưa chia sẻ" vì có thể link vừa gửi đi', () => {
  expect(json(render())).toContain('Chưa có ai tham gia.');
});

it('gỡ người khi link còn bật: báo trước là họ vào lại được bằng link', async () => {
  mockMembers = [{ userId: 'u1', displayName: 'Lan', source: 'LINK' }];
  mockLink.data = { link: { url: URL } };
  let r = render();
  await press(r, 'Tuỳ chọn cho Lan');
  await press(r, 'Gỡ khỏi khoá');
  expect(mockConfirm.mock.calls[0][0].message).toContain('vào lại được');
  mockLink.data = { link: null };
  r = render();
  await press(r, 'Tuỳ chọn cho Lan');
  await press(r, 'Gỡ khỏi khoá');
  expect(mockConfirm.mock.calls[1][0].message).not.toContain('vào lại được');
});

it('ghi xong thẻ NFC: báo bằng popup, không để dòng chữ trên màn', () => {
  mockNfcState = 'done';
  const r = render();
  expect(json(r)).toContain('Đã ghi thẻ');
  expect(json(r)).toContain('Đã hiểu');
});

it('chủ khoá chặn hoặc báo cáo được từng người học', async () => {
  mockMembers = [{ userId: 'u1', displayName: 'Lan', source: 'LINK' }];
  const r = render();
  await press(r, 'Tuỳ chọn cho Lan');
  await press(r, 'Báo cáo');
  expect(mockPush).toHaveBeenCalledWith(
    expect.objectContaining({ params: expect.objectContaining({ type: 'USER', id: 'u1' }) }),
  );
  await press(r, 'Tuỳ chọn cho Lan');
  mockConfirm.mockResolvedValueOnce(true);
  await press(r, 'Chặn');
  expect(mockBlock).toHaveBeenCalledWith('u1');
});
