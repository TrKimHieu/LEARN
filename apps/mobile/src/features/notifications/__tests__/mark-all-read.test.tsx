import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import type { NotificationList } from '@/contracts';
import { ApiClientError } from '@/lib/api-client';
import { useMarkAllRead } from '../notifications-api';

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));

it('đánh dấu đã đọc: huy hiệu tắt ngay, máy chủ từ chối thì hiện lại', async () => {
  let reject!: (e: Error) => void;
  mockApiFetch.mockReturnValue(new Promise((_, r) => (reject = r)));
  const qc = new QueryClient();
  qc.setQueryData(['notifications'], { unread: 1, notifications: [{ id: 'n', readAt: null }] });
  const data = () => qc.getQueryData<NotificationList>(['notifications'])!;
  const hook = {} as { current: ReturnType<typeof useMarkAllRead> };
  function Probe() {
    hook.current = useMarkAllRead();
    return null;
  }
  act(() => void create(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));
  await act(async () => hook.current.mutate());
  expect(data().unread).toBe(0);
  expect(data().notifications[0]!.readAt).toEqual(expect.any(String));
  await act(async () => {
    reject(new ApiClientError(500, undefined, 'x'));
    await new Promise((r) => setTimeout(r, 0));
  });
  expect(data().unread).toBe(1);
  qc.clear();
});
