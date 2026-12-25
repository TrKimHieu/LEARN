/**
 * Chạy router thật với `_layout.tsx`, `+not-found` và `+native-intent` thật: link phải mở đúng màn,
 * kể cả khi lúc mở link chưa đăng nhập. Chỉ giả auth, link của hệ điều hành và phần cần thiết bị.
 */
import { ExpoRoot, router, Stack } from 'expo-router';
import { getRouteInfoFromState } from 'expo-router/build/global-state/getRouteInfoFromState';
import { navigationRef } from 'expo-router/build/global-state/navigationRef';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import * as rootLayout from '@/app/_layout';
import * as nativeIntent from '@/app/+native-intent';
import NotFoundScreen from '@/app/+not-found';
import { releaseLink } from '@/lib/deep-link';

type Auth = {
  status: string;
  user: { emailVerifiedAt: string | null; role: string } | null;
  pendingEmail?: string;
};
let mockAuth: Auth = { status: 'loading', user: null };
const mockListeners = new Set<() => void>();
jest.mock('@/features/auth/auth-context', () => ({
  AuthProvider: ({ children }: { children: unknown }) => children,
  useAuth: () =>
    jest.requireActual('react').useSyncExternalStore(
      (listener: () => void) => {
        mockListeners.add(listener);
        return () => mockListeners.delete(listener);
      },
      () => mockAuth,
    ),
}));
// Link mà hệ điều hành đưa cho app lúc khởi động (jest-expo chạy nhánh iOS: `getLinkingURL`).
let mockUrl = '';
jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  getLinkingURL: () => mockUrl,
  createURL: (path: string) => `learn://${path}`,
  addEventListener: () => ({ remove: () => undefined }),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => null,
  setItem: async () => undefined,
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));
jest.mock('@/lib/offline/network', () => ({ startNetworkSync: () => undefined }));
jest.mock('@/features/offline/offline-provider', () => ({
  OfflineProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/offline-frame', () => ({
  OfflineFrame: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/server-connection-screen', () => ({
  ServerConnectionScreen: () => null,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null, LogoMark: () => null }));
jest.mock('@/features/notifications/push-registration', () => ({
  registerPushToken: async () => undefined,
  unregisterPushToken: async () => undefined,
}));
jest.mock('expo-notifications', () => ({
  addNotificationResponseReceivedListener: () => ({ remove: () => undefined }),
  setNotificationHandler: () => undefined,
  getLastNotificationResponse: () => null,
}));

const Empty = () => null;
// Đủ mọi màn mà `_layout.tsx` khai báo, để router không cảnh báo thiếu route.
const screens = [
  '(auth)/login',
  '(auth)/register',
  'language',
  '(tabs)/index',
  'review',
  'storage',
  'settings',
  'settings-password',
  'account',
  'history',
  '(tabs)/me',
  'delete-account',
  'deck/[deckId]',
  'deck-review',
  'flashcards-generate',
  'flashcards-drafts',
  'course/new',
  'course/[courseId]/index',
  'course/[courseId]/lesson/[lessonId]/index',
  'course/[courseId]/lesson/[lessonId]/practice',
  'course/[courseId]/lesson/[lessonId]/edit',
  'admin/index',
  'admin/ai-jobs/index',
  'admin/directory',
  'admin/ai-jobs/[jobId]',
  'verify-email',
];
const context = inMemoryContext({
  ...Object.fromEntries(screens.map((name) => [name, Empty])),
  '(auth)/_layout': () => <Stack />,
  '(tabs)/_layout': () => <Stack />,
  _layout: rootLayout, // cả module: router đọc `unstable_settings`
  '+not-found': NotFoundScreen,
  '+native-intent': nativeIntent,
});

const guest: Auth = { status: 'guest', user: null };
const unverified: Auth = { status: 'authed', user: { emailVerifiedAt: null, role: 'USER' } };
const signedIn: Auth = { status: 'authed', user: { emailVerifiedAt: '2026-01-01', role: 'USER' } };

async function setAuth(next: Auth) {
  await act(async () => {
    mockAuth = next;
    mockListeners.forEach((listener) => listener());
  });
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
}

/** Mở app từ một link, như hệ điều hành: lúc đầu phiên còn đang khôi phục. */
let tree: ReactTestRenderer | undefined;
async function openLink(url: string) {
  mockUrl = url;
  mockAuth = { status: 'loading', user: null };
  await act(async () => {
    tree = create(<ExpoRoot context={context} />);
  });
}

const pathname = () => getRouteInfoFromState(navigationRef.getRootState()).pathname;
const screenCount = (name: string) =>
  JSON.stringify(navigationRef.getRootState()).split(`"name":"${name}"`).length - 1;

beforeEach(() => {
  jest.useFakeTimers();
  releaseLink(false); // app thật khởi động lại từ đầu mỗi lần; trong test module còn trạng thái cũ
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
});

it('opens the linked course after the user signs in', async () => {
  await openLink('https://learn.example/courses/c1');
  await setAuth(guest);
  expect(pathname()).toBe('/login');

  await setAuth(signedIn);
  expect(pathname()).toBe('/course/c1');
});

it('opens the linked deck exactly once when a session is restored', async () => {
  await openLink('learn://decks/d1');
  await setAuth(signedIn);
  expect(pathname()).toBe('/deck/d1');
  expect(screenCount('deck/[deckId]')).toBe(1);
  expect(router.canGoBack()).toBe(true); // còn đường về trang chính
});

it('keeps the link while the email is still unverified', async () => {
  await openLink('learn://courses/c2');
  await setAuth(unverified);
  expect(pathname()).toBe('/verify-email');

  await setAuth(signedIn);
  expect(pathname()).toBe('/course/c2');
});

it('đăng ký xong vào màn nhập mã, đăng xuất về màn đăng nhập, không rơi vào màn Ngôn ngữ', async () => {
  await openLink('learn://');
  await setAuth(guest);
  await act(async () => router.push('/register'));
  await setAuth({ ...guest, pendingEmail: 'a@b.vn' });
  expect(pathname()).toBe('/verify-email');

  await setAuth(signedIn);
  expect(pathname()).toBe('/');
  await setAuth(guest);
  expect(pathname()).toBe('/login');
});
