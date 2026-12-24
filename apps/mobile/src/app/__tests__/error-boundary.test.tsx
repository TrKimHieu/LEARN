import { render, screen, userEvent } from '@testing-library/react-native';
import { ErrorBoundary } from '../_layout';

const mockReport = jest.fn((..._args: unknown[]): string | null => 'abcdef1234567890');
jest.mock('@/lib/monitoring', () => ({
  startMonitoring: () => undefined,
  reportError: (...a: unknown[]) => mockReport(...a),
}));
jest.mock('expo-notifications', () => ({ setNotificationHandler: () => undefined }));
jest.mock('@/features/auth/auth-context', () => ({}));
jest.mock('@/features/notifications/push-registration', () => ({}));
jest.mock('@/features/offline/offline-provider', () => ({}));
jest.mock('@/lib/offline/network', () => ({}));
jest.mock('@/components/offline-frame', () => ({}));
jest.mock('@/components/server-connection-screen', () => ({}));
jest.mock('@/components/mascot', () => ({}));
jest.mock('@/components/ui', () => ({}));
jest.mock('@/theme/theme', () => ({}));

it('lỗi render: báo đúng một lần, hiện mã lỗi và cho thử lại', async () => {
  const error = new Error('hỏng');
  const retry = jest.fn(async () => undefined);
  await render(<ErrorBoundary error={error} retry={retry} />);
  await screen.rerender(<ErrorBoundary error={error} retry={retry} />);
  expect(mockReport.mock.calls).toEqual([[error, 'render']]);
  expect(screen.getByText('Mã lỗi: abcdef12')).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
  expect(retry).toHaveBeenCalledTimes(1);
});
