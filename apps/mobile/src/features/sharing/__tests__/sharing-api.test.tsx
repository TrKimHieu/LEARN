import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useHideCourse, useJoinShare } from '../sharing-api';

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => {
  const actual = jest.requireActual('@/lib/api-client');
  return { ...actual, apiFetch: (...a: unknown[]) => mockApiFetch(...a) };
});

let hide: ReturnType<typeof useHideCourse>;
let join: ReturnType<typeof useJoinShare>;
let tree: ReactTestRenderer;
let qc: QueryClient;
function Probe() {
  const h = useHideCourse('c1');
  const j = useJoinShare();
  useEffect(() => {
    hide = h;
    join = j;
  });
  return null;
}
beforeEach(() => {
  mockApiFetch.mockReset().mockResolvedValue({});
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

const invalidatedKeys = (spy: jest.SpyInstance) => spy.mock.calls.map(([f]) => f?.queryKey);

it('làm mới danh sách khoá và tiến độ sau khi ẩn khoá', async () => {
  const spy = jest.spyOn(qc, 'invalidateQueries');
  await act(async () => {
    await hide.mutateAsync();
  });
  expect(invalidatedKeys(spy)).toEqual(expect.arrayContaining([['courses'], ['progress']]));
});

it('làm mới danh sách khoá sau khi tham gia qua link', async () => {
  const spy = jest.spyOn(qc, 'invalidateQueries');
  await act(async () => {
    await join.mutateAsync('tok');
  });
  expect(invalidatedKeys(spy)).toEqual(expect.arrayContaining([['courses'], ['progress']]));
});
