import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { setOutboxSink } from '@/lib/offline/outbox';
import { useStartLesson } from '../learning-api';

jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: () => Promise.reject(new (jest.requireActual('@/lib/api-client').ApiClientError)(0, 'NETWORK', 'x')),
}));

it('mở bài lần đầu lúc mất mạng: xếp hàng và đổi sang Đang học ngay', async () => {
  onlineManager.setOnline(false);
  const sink = jest.fn(async () => undefined);
  setOutboxSink(sink);
  const qc = new QueryClient();
  const l = { id: 'l1', progressStatus: 'NOT_STARTED', bestScore: null };
  qc.setQueryData(['courses', 'c1', 'lessons'], { lessons: [l] });
  qc.setQueryData(['courses', 'c1', 'lessons', 'l1'], { id: 'l1', progress: { status: 'NOT_STARTED' } });
  let start!: ReturnType<typeof useStartLesson>;
  function Probe() {
    start = useStartLesson('c1', 'l1');
    return null;
  }
  act(() => void create(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));
  await act(async () => void (await start.mutateAsync()));
  expect(sink).toHaveBeenCalledTimes(1);
  expect(qc.getQueryData(['courses', 'c1', 'lessons'])).toEqual({ lessons: [{ ...l, progressStatus: 'IN_PROGRESS' }] });
  expect(qc.getQueryData(['courses', 'c1', 'lessons', 'l1'])).toMatchObject({ progress: { status: 'IN_PROGRESS' } });
  onlineManager.setOnline(true);
  setOutboxSink(null);
  qc.clear();
});
