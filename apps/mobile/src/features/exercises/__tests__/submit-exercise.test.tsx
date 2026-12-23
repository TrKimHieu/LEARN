import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { ApiClientError } from '@/lib/api-client';
import { setOutboxSink } from '@/lib/offline/outbox';
import { useSubmitExercise } from '../exercises-api';

/**
 * TEST NỘP BÀI TẬP (LRN-03, LRN-04, OFF-01)
 *
 * Quy tắc cần giữ: mỗi lượt nộp mang một Idempotency-Key. Nộp lại (bấm "Thử lại", hoặc xếp hàng rồi
 * gửi lại khi có mạng) phải dùng ĐÚNG key đó để server không ghi điểm hai lần.
 */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));
let mockUuid = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `uuid-${++mockUuid}` }));

const PATH = '/api/v1/lessons/l1/exercise/submit';
const INPUT = { answers: [{ questionId: 'q1', value: 'B' }] } as never;
const RESULT = { score: 1 } as never;

async function setup(sessionKey?: string) {
  const client = new QueryClient();
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  let hook!: ReturnType<typeof useSubmitExercise>;
  function Probe() {
    hook = useSubmitExercise('c1', 'l1', sessionKey);
    return null;
  }
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });
  const submit = async () => {
    let out: unknown;
    await act(async () => {
      out = await hook.mutateAsync(INPUT).catch((e: unknown) => e);
    });
    return out;
  };
  return { submit, invalidate, unmount: () => act(() => tree.unmount()) };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUuid = 0;
});
afterEach(() => setOutboxSink(null));

it('nộp thành công: POST đúng đường dẫn kèm Idempotency-Key và làm mới tiến độ', async () => {
  mockApiFetch.mockResolvedValue(RESULT);
  const { submit, invalidate, unmount } = await setup();

  expect(await submit()).toBe(RESULT);

  expect(mockApiFetch).toHaveBeenCalledWith(PATH, {
    method: 'POST',
    body: INPUT,
    headers: { 'Idempotency-Key': 'uuid-1' },
  });
  const keys = invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey));
  expect(keys).toEqual(
    expect.arrayContaining([
      JSON.stringify(['lessons', 'l1', 'exercise']),
      JSON.stringify(['progress']),
      JSON.stringify(['courses']),
    ]),
  );
  unmount();
});

it('nộp lại trong cùng phiên (sessionKey) dùng CÙNG key, không tạo lượt mới', async () => {
  mockApiFetch.mockRejectedValueOnce(new ApiClientError(500, 'X', 'lỗi')).mockResolvedValue(RESULT);
  const { submit, unmount } = await setup('phien-1');

  await submit(); // lần 1 lỗi 5xx
  await submit(); // bấm "Thử lại"

  const keys = mockApiFetch.mock.calls.map((c) => c[1].headers['Idempotency-Key']);
  expect(keys).toEqual(['phien-1', 'phien-1']);
  unmount();
});

it('không có sessionKey: mỗi lượt nộp là một key khác nhau', async () => {
  mockApiFetch.mockResolvedValue(RESULT);
  const { submit, unmount } = await setup();

  await submit();
  await submit();

  const keys = mockApiFetch.mock.calls.map((c) => c[1].headers['Idempotency-Key']);
  expect(keys).toEqual(['uuid-1', 'uuid-2']);
  unmount();
});

it('mất mạng: xếp hàng với đúng key, trả undefined và KHÔNG làm mới dữ liệu', async () => {
  mockApiFetch.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'mất mạng'));
  const queued: unknown[] = [];
  setOutboxSink(async (req) => void queued.push(req));
  const { submit, invalidate, unmount } = await setup('phien-2');

  expect(await submit()).toBeUndefined();

  expect(queued).toEqual([{ method: 'POST', path: PATH, body: INPUT, eventId: 'phien-2' }]);
  expect(invalidate).not.toHaveBeenCalled(); // chưa tới server nên chưa có gì để làm mới
  unmount();
});

it('server từ chối (4xx): ném lỗi thật, không xếp hàng', async () => {
  mockApiFetch.mockRejectedValue(new ApiClientError(422, 'INVALID', 'Dữ liệu sai'));
  const queued: unknown[] = [];
  setOutboxSink(async (req) => void queued.push(req));
  const { submit, unmount } = await setup();

  expect(await submit()).toMatchObject({ status: 422 });
  expect(queued).toHaveLength(0);
  unmount();
});

it('máy báo offline: vẫn vào hàng chờ trên máy ngay, không bị tạm dừng trong RAM', async () => {
  onlineManager.setOnline(false);
  try {
    mockApiFetch.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'mất mạng'));
    const queued: unknown[] = [];
    setOutboxSink(async (req) => void queued.push(req));
    const { submit, unmount } = await setup('phien-3');
    expect(await submit()).toBeUndefined();
    expect(queued).toHaveLength(1);
    unmount();
  } finally {
    onlineManager.setOnline(true);
  }
});
