import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from '@/components/ui';
import { ApiClientError } from '@/lib/api-client';
import { AiJobProgress } from '../components/ai-job-progress';

let mockJob: Record<string, unknown>;
let mockCancelError: Error | null = null;
const mockRefetch = jest.fn();
const mockInvalidate = jest.fn();
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: (...a: unknown[]) => mockInvalidate(...a) }),
}));
jest.mock('@/features/credits/credits-api', () => ({ refreshCredits: jest.fn() }));
jest.mock('../ai-api', () => ({
  partialFailuresOf: (e: { detail?: { partialFailures?: unknown[] } } | null) =>
    e?.detail?.partialFailures ?? [],
  useAiJob: () => ({ refetch: mockRefetch, ...mockJob }),
  useCancelAiJob: () => ({ mutate: jest.fn(), isPending: false, error: mockCancelError }),
}));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

let tree: ReactTestRenderer;
const onDone = jest.fn();
const open = () =>
  act(() => {
    tree = create(<AiJobProgress jobId="j1" onDone={onDone} />);
  });
const text = () => JSON.stringify(tree.toJSON());
const buttons = () => tree.root.findAllByType(Button).map((b) => b.props.label as string);
const press = (label: string) =>
  act(() =>
    tree.root
      .findAllByType(Button)
      .find((b) => b.props.label === label)!
      .props.onPress(),
  );
const running = { status: 'RUNNING', progress: 40, progressLabel: 'Soạn bài học', error: null };

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(() => tree.unmount()));

it('rớt mạng giữa chừng: vẫn hiện tiến độ đã biết', () => {
  mockJob = { data: running, isError: true, error: new Error('mạng') };
  open();
  expect(text()).toContain('Soạn bài học');
  expect(buttons()).toEqual(['Dừng']);
});

it('chưa đọc được tiến độ: thử lại, không bỏ mất job đang chạy', () => {
  mockJob = { data: undefined, isError: true, error: new Error('mạng') };
  open();
  press('Thử lại');
  expect(mockRefetch).toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
});

it('job không còn tồn tại thì đóng được', () => {
  mockJob = {
    data: undefined,
    isError: true,
    error: new ApiClientError(404, 'NOT_FOUND', 'Không tìm thấy job.'),
  };
  open();
  press('Đóng');
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('không đưa thông báo thô của thư viện AI cho người học', () => {
  mockJob = {
    data: {
      ...running,
      status: 'FAILED',
      error: { code: 'AI_GENERATION_FAILED', message: 'ZodError: invalid_type', detail: null },
    },
  };
  open();
  expect(text()).not.toContain('ZodError');
  expect(text()).toContain('Credit đã được hoàn');
});

it('xong một phần: nêu tên phần thiếu, không nêu lỗi kỹ thuật', () => {
  mockJob = {
    data: {
      ...running,
      status: 'SUCCEEDED',
      error: {
        code: 'PARTIAL_FAILURES',
        detail: { partialFailures: [{ node: 'Quang hợp', errors: ['schema mismatch'] }] },
      },
    },
  };
  open();
  expect(text()).toContain('Quang hợp');
  expect(text()).not.toContain('schema mismatch');
});

it('bấm Dừng mà hỏng: báo ra, không im lặng', () => {
  mockCancelError = new Error('mạng');
  mockJob = { data: running };
  open();
  expect(text()).toContain('Chưa dừng được');
  mockCancelError = null;
});
