import { onlineManager } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ApiClientError } from '@/lib/api-client';
import ShareLinkScreen from '../share/[token]';

const mockJoin = jest.fn();
let mockError: unknown = null;
jest.mock('@/features/sharing/sharing-api', () => ({
  useJoinShare: () => ({ mutate: mockJoin, isError: !!mockError, error: mockError }),
}));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
  useLocalSearchParams: () => ({ token: 't1' }),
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
const open = () =>
  act(() => {
    r = create(<ShareLinkScreen />);
  });
beforeEach(() => mockJoin.mockClear());
afterEach(() => {
  act(() => r.unmount());
  act(() => onlineManager.setOnline(true));
});

it('mất mạng lúc mở link: có mạng lại thì tự vào khoá', () => {
  act(() => onlineManager.setOnline(false));
  mockError = new Error('Network request failed');
  open();
  expect(mockJoin).toHaveBeenCalledTimes(1);
  act(() => onlineManager.setOnline(true));
  expect(mockJoin).toHaveBeenCalledTimes(2);
});

it('link đã tắt: có mạng lại cũng không gọi lại', () => {
  act(() => onlineManager.setOnline(false));
  mockError = new ApiClientError(404, 'NOT_FOUND', 'Link chia sẻ không còn hiệu lực.');
  open();
  act(() => onlineManager.setOnline(true));
  expect(mockJoin).toHaveBeenCalledTimes(1);
});
