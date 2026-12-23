import { render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { CrashTools } from '../crash-tools';

let mockEnabled = true;
let mockTesting = true;
const mockCrash = jest.fn();
jest.mock('@/lib/monitoring', () => ({
  get monitoringEnabled() {
    return mockEnabled;
  },
  reportError: () => 'event-42',
  crashNatively: () => mockCrash(),
}));
jest.mock('@/lib/testing-mode', () => ({ testingAvailable: () => mockTesting }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));

beforeEach(() => {
  mockEnabled = mockTesting = true;
  mockCrash.mockClear();
});
afterEach(() => jest.restoreAllMocks());

it('gửi lỗi thử thì hiện Event ID', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await render(<CrashTools />);
  await userEvent.press(screen.getByRole('button', { name: 'Gửi lỗi thử' }));
  expect(alert).toHaveBeenCalledWith('Đã tạo lỗi thử', 'Event ID: event-42');
});

it('crash chỉ chạy sau khi xác nhận', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await render(<CrashTools />);
  await userEvent.press(screen.getByRole('button', { name: 'Thử crash ứng dụng' }));
  expect(mockCrash).not.toHaveBeenCalled();
  alert.mock.calls[0]![2]!.find((b) => b.text === 'Crash')!.onPress!();
  await Promise.resolve();
  await Promise.resolve();
  expect(mockCrash).toHaveBeenCalledTimes(1);
});

it.each([
  ['bản production', true, false],
  ['chưa có DSN', false, true],
])('%s: không hiện nút thử', async (_name, enabled, testing) => {
  mockEnabled = enabled;
  mockTesting = testing;
  await render(<CrashTools />);
  expect(screen.queryByRole('button')).toBeNull();
});
