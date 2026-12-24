import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useCreditOrder } from '../credits-api';

const mockFetch = jest.fn();
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockFetch(...a),
}));

let r: ReactTestRenderer;
let client: QueryClient;
const mount = async (Probe: () => null) => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    r = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });
};
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => r.unmount());
  client.clear();
  focusManager.setFocused(undefined);
  jest.useRealTimers();
});

const order = (status: string) => ({ id: 'o1', status });
const Order = () => {
  useCreditOrder('o1');
  return null;
};

it('sang app ngân hàng rồi quay lại: hỏi ngay, và vẫn hỏi tiếp tới khi tiền về', async () => {
  mockFetch.mockResolvedValue(order('PENDING'));
  await mount(Order);
  await wait(4000);
  expect(mockFetch).toHaveBeenCalledTimes(2);

  await act(async () => focusManager.setFocused(false));
  await wait(60_000);
  expect(mockFetch).toHaveBeenCalledTimes(2); // app khuất thì không hỏi

  await act(async () => focusManager.setFocused(true));
  await wait(0);
  expect(mockFetch).toHaveBeenCalledTimes(3);

  mockFetch.mockResolvedValue(order('PAID'));
  await wait(4000);
  expect(mockFetch).toHaveBeenCalledTimes(4);
  await wait(20_000);
  expect(mockFetch).toHaveBeenCalledTimes(4); // tiền về rồi thì thôi
});

it('đơn hết hạn vẫn hỏi tiếp: tiền tới muộn máy chủ vẫn cộng', async () => {
  mockFetch.mockResolvedValue(order('EXPIRED'));
  await mount(Order);
  await wait(4000);
  expect(mockFetch).toHaveBeenCalledTimes(2);
});
