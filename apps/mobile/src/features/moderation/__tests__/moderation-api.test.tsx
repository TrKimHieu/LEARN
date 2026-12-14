import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useBlockUser, useReport } from '../moderation-api';

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => {
  const actual = jest.requireActual('@/lib/api-client');
  return { ...actual, apiFetch: (...a: unknown[]) => mockApiFetch(...a) };
});

let block: ReturnType<typeof useBlockUser>;
let report: ReturnType<typeof useReport>;
let tree: ReactTestRenderer;
let qc: QueryClient;
function Probe() {
  const b = useBlockUser();
  const r = useReport();
  useEffect(() => {
    block = b;
    report = r;
  });
  return null;
}
beforeEach(() => {
  mockApiFetch.mockReset().mockResolvedValue({ ok: true });
  qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  act(() => {
    tree = create(
      <QueryClientProvider client={qc}>
        <Probe />
      </QueryClientProvider>,
    );
  });
});
afterEach(() => {
  act(() => tree.unmount());
  qc.clear();
});

it('gửi báo cáo tới /reports', async () => {
  const input = { targetType: 'COURSE' as const, targetId: 'c1', reason: 'SPAM' as const };
  await act(async () => {
    await report.mutateAsync(input);
  });
  expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/reports', { method: 'POST', body: input });
});

it('chặn xong làm mới danh sách chặn, bạn bè và khoá học', async () => {
  const spy = jest.spyOn(qc, 'invalidateQueries');
  await act(async () => {
    await block.mutateAsync('u2');
  });
  expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/blocks/u2', { method: 'POST' });
  expect(spy.mock.calls.map(([f]) => f?.queryKey)).toEqual(
    expect.arrayContaining([['blocks'], ['friends'], ['courses']]),
  );
});
