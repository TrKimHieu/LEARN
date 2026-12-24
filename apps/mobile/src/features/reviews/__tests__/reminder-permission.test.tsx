import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { registerPushToken } from '@/features/notifications/push-registration';
import {
  ensureNotificationPermission,
  hasNotificationPermission,
  scheduleAt,
} from '@/lib/notifications';
import { syncStudyReminder, useReviewReminder } from '../reminder';

/** Tài khoản mặc định bật nhắc học, nhưng máy chưa cho phép thì không được hiện là đang bật. */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));
jest.mock('@/lib/notifications', () => ({
  cancelScheduled: jest.fn(),
  ensureNotificationPermission: jest.fn(),
  hasNotificationPermission: jest.fn(),
  scheduleAt: jest.fn(),
}));
jest.mock('@/lib/api-client', () => ({ apiFetch: jest.fn(async () => ({})) }));
jest.mock('@/features/notifications/push-registration', () => ({ registerPushToken: jest.fn() }));
jest.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { reviewReminder: true } }),
}));

let reminder!: ReturnType<typeof useReviewReminder>;
let tree: ReactTestRenderer;
function Probe() {
  const value = useReviewReminder();
  useEffect(() => {
    reminder = value;
  });
  return null;
}
const open = async (granted: boolean) => {
  (hasNotificationPermission as jest.Mock).mockResolvedValue(granted);
  await act(async () => {
    tree = create(<Probe />);
  });
};
afterEach(() => act(() => tree.unmount()));

it('chưa có quyền: hiện là tắt', async () => {
  await open(false);
  expect(reminder.enabled).toBe(false);
});

it('đã có quyền: theo lựa chọn của tài khoản', async () => {
  await open(true);
  expect(reminder.enabled).toBe(true);
});

it('bật và cho phép: hiện là bật, đăng ký nhận thông báo đẩy ngay', async () => {
  await open(false);
  (ensureNotificationPermission as jest.Mock).mockResolvedValue(true);
  await act(async () => void (await reminder.set(true)));
  expect(reminder.enabled).toBe(true);
  expect(registerPushToken).toHaveBeenCalled();
});

it('cho phép thông báo xong thì hẹn nhắc luôn, không đợi mở lại app', async () => {
  await open(false);
  await syncStudyReminder(['Bài: A'], new Date(), 0, 20);
  (scheduleAt as jest.Mock).mockClear();
  (ensureNotificationPermission as jest.Mock).mockResolvedValue(true);
  await act(async () => void (await reminder.set(true)));
  expect(scheduleAt).toHaveBeenCalled();
});
