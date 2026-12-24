import * as N from 'expo-notifications';
import {
  ensureNotificationPermission,
  onNotificationTap,
  scheduleAt,
  showWhileOpen,
} from '../notifications';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
}));

const m = N as jest.Mocked<typeof N>;
beforeEach(() => {
  jest.clearAllMocks();
  m.getPermissionsAsync.mockResolvedValue({ granted: true } as never);
});

it('chưa có quyền thì không hẹn: Android tự bật hộp xin quyền khi app tạo thông báo', async () => {
  m.getPermissionsAsync.mockResolvedValue({ granted: false } as never);
  await scheduleAt('x', new Date(Date.now() + 60_000), 'T', 'B');
  expect(m.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('replaces the previous schedule for the same id', async () => {
  const at = new Date(Date.now() + 60_000);
  await scheduleAt('x', at, 'T', 'B');
  expect(m.cancelScheduledNotificationAsync).toHaveBeenCalledWith('x');
  expect(m.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: 'x',
    content: { title: 'T', body: 'B' },
    trigger: { type: 'date', date: at },
  });
});

it('does not schedule a time in the past', async () => {
  await scheduleAt('x', new Date(Date.now() - 1), 'T', 'B');
  expect(m.scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('does not ask again after the user said no', async () => {
  m.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
  expect(await ensureNotificationPermission()).toBe(false);
  expect(m.requestPermissionsAsync).not.toHaveBeenCalled();
});

it('asks when allowed and returns the answer', async () => {
  m.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true } as never);
  m.requestPermissionsAsync.mockResolvedValue({ granted: true } as never);
  expect(await ensureNotificationPermission()).toBe(true);
});

it('đang mở app vẫn hiện thông báo', async () => {
  showWhileOpen();
  const handler = m.setNotificationHandler.mock.calls[0]![0]!;
  expect(await handler.handleNotification({} as never)).toMatchObject({ shouldShowBanner: true });
});

const response = (url?: string) =>
  ({ notification: { request: { content: { data: { url } } } } }) as never;

it('bấm thông báo lúc app đã tắt hẳn: mở lại vẫn tới đúng chỗ, và chỉ một lần', () => {
  m.getLastNotificationResponse.mockReturnValueOnce(response('/share/abc'));
  const open = jest.fn();
  onNotificationTap(open);
  expect(open).toHaveBeenCalledWith('/share/abc');
  expect(m.clearLastNotificationResponse).toHaveBeenCalled();
});

it('bấm thông báo lúc app đang chạy', () => {
  const open = jest.fn();
  onNotificationTap(open);
  expect(open).not.toHaveBeenCalled();
  m.addNotificationResponseReceivedListener.mock.calls[0]![0](response('/deck/1'));
  expect(open).toHaveBeenCalledWith('/deck/1');
});
