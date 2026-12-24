import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Platform } from 'react-native';
import { NfcReceiveButton } from '../nfc-share';

class MockUserCancel extends Error {}
const mockRequest = jest.fn();
const mockCancel = jest.fn(async () => undefined);
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-nfc-manager', () => ({
  __esModule: true,
  default: {
    isSupported: async () => true,
    isEnabled: async () => true,
    start: async () => undefined,
    requestTechnology: () => mockRequest(),
    cancelTechnologyRequest: () => mockCancel(),
  },
  NfcTech: {},
  Ndef: {},
  NfcError: { UserCancel: MockUserCancel },
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const os = Platform.OS;
let r: ReactTestRenderer;
beforeEach(() => {
  Platform.OS = 'android';
  act(() => {
    r = create(<NfcReceiveButton />);
  });
});
afterEach(() => {
  act(() => r.unmount());
  Platform.OS = os;
});
const read = () =>
  act(async () => {
    await r.root
      .findAll((n) => n.props.accessibilityLabel === 'Nhận từ thẻ NFC' && n.props.onPress)[0]!
      .props.onPress();
  });

it('tự bấm Huỷ thì không báo lỗi', async () => {
  mockRequest.mockRejectedValueOnce(new MockUserCancel());
  await read();
  expect(JSON.stringify(r.toJSON())).not.toContain('thất bại');
});

it('đọc hỏng thật thì vẫn báo', async () => {
  mockRequest.mockRejectedValueOnce(new Error('tag was lost'));
  await read();
  expect(JSON.stringify(r.toJSON())).toContain('Đọc thẻ thất bại');
});

it('rời màn lúc đang chờ thẻ thì thôi chờ, không mở khoá học sau lưng', async () => {
  mockRequest.mockReturnValueOnce(new Promise(() => undefined));
  act(() => {
    r.root
      .findAll((n) => n.props.accessibilityLabel === 'Nhận từ thẻ NFC' && n.props.onPress)[0]!
      .props.onPress();
  });
  mockCancel.mockClear();
  act(() => r.unmount());
  expect(mockCancel).toHaveBeenCalled();
});
