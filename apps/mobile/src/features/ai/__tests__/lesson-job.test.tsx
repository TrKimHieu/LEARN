import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useLessonJob } from '../lesson-job';

const mockFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({ apiFetch: (...a: unknown[]) => mockFetch(...a) }));

type Job = ReturnType<typeof useLessonJob>;
const seen: Record<string, Job> = {};
const onRender = (name: string, job: Job) => void (seen[name] = job);
function Probe({ name }: { name: string }) {
  onRender(name, useLessonJob('c1'));
  return null;
}
let tree: ReactTestRenderer;
let client: QueryClient;
const settle = () => act(async () => new Promise<void>((r) => setTimeout(r, 20)));
const open = async () => {
  act(() => {
    tree = create(
      <QueryClientProvider client={client}>
        <Probe name="home" />
        <Probe name="course" />
      </QueryClientProvider>,
    );
  });
  await settle();
};
const job = (id: string, status: string, type = 'GENERATE_LESSONS') => ({ id, status, type });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});
afterEach(() => {
  act(() => tree.unmount());
  client.clear();
});

it('mở lại app: tìm lại job tạo bài đang chạy của khoá', async () => {
  mockFetch.mockResolvedValue({
    jobs: [job('x', 'RUNNING', 'GENERATE_FLASHCARDS'), job('y', 'SUCCEEDED'), job('z', 'RUNNING')],
  });
  await open();
  expect(mockFetch.mock.calls[0]![0]).toBe('/api/v1/ai/jobs?courseId=c1');
  expect(seen.home!.jobId).toBe('z');
});

it('bắt đầu ở màn này thì màn kia cũng thấy; xong thì cả hai bỏ', async () => {
  mockFetch.mockResolvedValue({ jobs: [] });
  await open();
  expect(seen.course!.jobId).toBeNull();
  act(() => seen.home!.setJobId('j1'));
  await settle();
  expect(seen.course!.jobId).toBe('j1');
  act(() => seen.course!.setJobId(null));
  await settle();
  expect(seen.home!.jobId).toBeNull();
});

it('tải lại lúc job vừa xong: giữ job tới khi người dùng thấy kết quả', async () => {
  mockFetch.mockResolvedValue({ jobs: [job('z', 'RUNNING')] });
  await open();
  mockFetch.mockResolvedValue({ jobs: [job('z', 'SUCCEEDED')] });
  await act(async () => client.invalidateQueries());
  await settle();
  expect(seen.home!.jobId).toBe('z');
});

it('đóng job thì bài học và lộ trình của khoá được tải lại', async () => {
  mockFetch.mockResolvedValue({ jobs: [] });
  await open();
  client.setQueryData(['courses', 'c1', 'path'], {});
  act(() => seen.home!.setJobId('j1'));
  expect(client.getQueryState(['courses', 'c1', 'path'])!.isInvalidated).toBe(false);
  act(() => seen.home!.setJobId(null));
  expect(client.getQueryState(['courses', 'c1', 'path'])!.isInvalidated).toBe(true);
});
