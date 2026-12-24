import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import NotificationsScreen from '../notifications';

const mockMarkAll = jest.fn();
let mockUnread = 1;
jest.mock('@/features/notifications/notifications-api', () => ({
  useNotifications: () => ({ data: { notifications: [], unread: mockUnread }, refetch: jest.fn() }),
  useMarkAllRead: () => ({ mutate: mockMarkAll, isPending: false }),
}));
jest.mock('@/features/courses/courses-api', () => ({ useCourses: () => ({ data: undefined }) }));
jest.mock('@/features/flashcards/flashcards-api', () => ({
  useDecks: () => ({ data: undefined }),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const open = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<NotificationsScreen />);
  });
  return r;
};
beforeEach(() => mockMarkAll.mockClear());

it('xem xong rời màn thì mọi thông báo thành đã đọc, không cần bấm nút', () => {
  mockUnread = 1;
  const r = open();
  expect(mockMarkAll).not.toHaveBeenCalled(); // còn đang xem: dòng mới vẫn in đậm
  act(() => r.unmount());
  expect(mockMarkAll).toHaveBeenCalledTimes(1);
});

it('không có gì mới thì không gọi máy chủ', () => {
  mockUnread = 0;
  const r = open();
  act(() => r.unmount());
  expect(mockMarkAll).not.toHaveBeenCalled();
});
