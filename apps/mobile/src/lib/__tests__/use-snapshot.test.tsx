import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useSnapshot } from '../use-snapshot';

let tree: ReactTestRenderer;
let client: QueryClient;
const mockFetch = jest.fn<Promise<string>, []>();

function Probe() {
  const data = useSnapshot(
    useQuery({ queryKey: ['k'], queryFn: mockFetch, staleTime: 0, retry: false }),
  );
  return data ?? null;
}
const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));
const open = () =>
  act(async () => {
    tree = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData(['k'], 'cũ');
});
afterEach(() => {
  act(() => tree.unmount());
  client.clear();
});

it('có bản lưu cũ: chờ bản mới rồi mới chụp', async () => {
  let done!: (v: string) => void;
  mockFetch.mockReturnValue(new Promise((r) => (done = r)));
  await open();
  expect(tree.toJSON()).toBeNull();
  await act(async () => done('mới'));
  await settle();
  expect(tree.toJSON()).toBe('mới');
});

it('chụp rồi thì giữ nguyên dù dữ liệu đổi giữa phiên', async () => {
  mockFetch.mockResolvedValue('mới');
  await open();
  await settle();
  act(() => {
    client.setQueryData(['k'], 'đổi giữa phiên');
  });
  await settle();
  expect(tree.toJSON()).toBe('mới');
});

it('tải lỗi thì dùng bản lưu', async () => {
  mockFetch.mockRejectedValue(new Error('x'));
  await open();
  await settle();
  expect(tree.toJSON()).toBe('cũ');
});
