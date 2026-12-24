import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { OfflineFrame } from '../offline-frame';

let mockOnline = true;
let mockDown = false;
let mockPending = 0;
let mockKeyboard = false;
jest.mock('@/lib/offline/network', () => ({ useIsOnline: () => mockOnline }));
jest.mock('@/lib/server-connection', () => ({ useServerDisconnected: () => mockDown }));
jest.mock('@/features/offline/offline-provider', () => ({
  useOffline: () => ({ pendingCount: mockPending }),
}));
jest.mock('@/components/keyboard-frame', () => ({ useKeyboardOpen: () => mockKeyboard }));
jest.mock('../ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));

const Probe = () => <Text>{`lề ${useSafeAreaInsets().bottom}`}</Text>;
const show = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(
      <SafeAreaInsetsContext.Provider value={{ top: 40, bottom: 34, left: 0, right: 0 }}>
        <OfflineFrame>
          <Probe />
        </OfflineFrame>
      </SafeAreaInsetsContext.Provider>,
    );
  });
  const text = JSON.stringify(r.toJSON());
  act(() => r.unmount());
  return text;
};
beforeEach(() => {
  mockOnline = true;
  mockDown = false;
  mockPending = 0;
  mockKeyboard = false;
});

it('có mạng: không có dải, màn giữ lề dưới', () => {
  expect(show()).toContain('lề 34');
  expect(show()).not.toContain('Mất mạng');
});

it('mất mạng: dải nằm dưới nội dung chứ không đè lên, và ghi số việc chờ gửi', () => {
  mockOnline = false;
  mockPending = 3;
  const text = show();
  expect(text).toContain('Mất mạng · 3 thao tác chờ gửi');
  expect(text).toContain('lề 0');
});

it('có mạng nhưng máy chủ không trả lời: nói đúng nguyên nhân', () => {
  mockDown = true;
  expect(show()).toContain('Mất kết nối máy chủ');
});

it('đang gõ: dải nhường chỗ cho ô nhập', () => {
  mockOnline = false;
  mockKeyboard = true;
  expect(show()).not.toContain('Mất mạng');
});
