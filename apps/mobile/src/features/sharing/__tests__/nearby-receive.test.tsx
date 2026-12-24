import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { NearbyReceive } from '../nearby-share';

const mockListeners: Record<string, () => void> = {};
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('munim-bluetooth', () => ({
  requestBluetoothPermission: async () => true,
  isBluetoothEnabled: async () => true,
  addScanResultsListener: () => () => undefined,
  addEventListener: (name: string, run: () => void) => {
    mockListeners[name] = run;
    return () => undefined;
  },
  startScan: jest.fn(),
  stopScan: jest.fn(),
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

let r: ReactTestRenderer;
beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => {
    r = create(<NearbyReceive />);
  });
});
afterEach(() => {
  act(() => r.unmount());
  jest.useRealTimers();
});
const shown = () => JSON.stringify(r.toJSON());

it('dò mãi không thấy máy nào: nói rõ người gửi cần làm gì, vẫn dò tiếp', () => {
  expect(shown()).toContain('Đang tìm máy ở gần…');
  expect(shown()).not.toContain('Chưa thấy máy nào');
  act(() => jest.advanceTimersByTime(15000));
  expect(shown()).toContain('Chưa thấy máy nào');
  expect(shown()).toContain('Đang tìm máy ở gần…');
});

it('Bluetooth hỏng: báo lỗi bằng câu thường, không kèm mã máy', () => {
  act(() => mockListeners.scanFailed!());
  expect(shown()).toContain('Không dò được Bluetooth');
  expect(shown()).not.toMatch(/undefined|\(/);
});
