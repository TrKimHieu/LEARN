import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AdminAiJobScreen from '@/app/admin/ai-jobs/[jobId]';
import { apiFetch } from '@/lib/api-client';
import { isPinned } from '@/test/pinned';

const mockJob = {
  id: 'j1',
  type: 'GENERATE_LESSONS',
  status: 'FAILED',
  courseTitle: 'Tiếng Anh',
  requesterEmail: 'a@vidu.com',
  progress: 0,
  progressLabel: null,
  attempt: 1,
  queuedAt: '2026-12-01T00:00:00Z',
  finishedAt: null,
  error: null,
  inputParams: {},
  runs: [],
};
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: jest.fn(),
}));
jest.mock('@/lib/config', () => ({
  config: { environment: 'development', apiUrl: 'https://api.test' },
}));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ jobId: 'j1' }),
}));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

let status: string;
let client: QueryClient;
let r: ReactTestRenderer;
const jobCalls = () =>
  (apiFetch as jest.Mock).mock.calls.filter(([path]) => path === '/api/v1/admin/ai-jobs/j1').length;
async function mount(initial: string) {
  status = initial;
  (apiFetch as jest.Mock).mockImplementation(async (path: string) =>
    path.endsWith('audit-log')
      ? {
          entries: [
            {
              id: 'e1',
              action: 'ai_job.retry',
              actorEmail: 'q@vidu.com',
              createdAt: mockJob.queuedAt,
            },
          ],
        }
      : { ...mockJob, status },
  );
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    r = create(
      <QueryClientProvider client={client}>
        <AdminAiJobScreen />
      </QueryClientProvider>,
    );
  });
  await wait(100);
}
const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => r.unmount());
  client.clear();
  jest.useRealTimers();
});

it('job đang chạy thì tự cập nhật tới khi xong, xong thì thôi hỏi', async () => {
  await mount('RUNNING');
  const before = jobCalls();
  status = 'SUCCEEDED';
  await wait(6000);
  expect(jobCalls()).toBe(before + 1);
  await wait(20000);
  expect(jobCalls()).toBe(before + 1);
});

it('nút Chạy lại ghim ở đáy; nhật ký ghi bằng tiếng Việt', async () => {
  await mount('FAILED');
  expect(isPinned(r, 'Chạy lại job')).toBe(true);
  expect(r.root.findAll((n) => n.props.children === 'Chạy lại').length).toBeGreaterThan(0);
});
