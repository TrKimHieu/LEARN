import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import type { MistakesResponse } from '@/contracts';
import { ApiClientError } from '@/lib/api-client';
import { setOutboxSink } from '@/lib/offline/outbox';
import { usePracticeMistake } from '../mistakes-api';

/** LUYỆN LỖI SAI KHI MẤT MẠNG (OFF-12): chấm bằng đáp án đã tải, đếm chuỗi như máy chủ, gửi sau. */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));

let qc: QueryClient;
let api: ReturnType<typeof usePracticeMistake>;
const sink = jest.fn(async (_: unknown) => undefined);
const setup = (keys: string[], streak = 0) => {
  qc = new QueryClient();
  qc.setQueryData(['mistakes', 'all'], {
    items: [
      { question: { id: 'q1' }, wrongCount: 1, correctStreak: streak },
      { question: { id: 'q2' } },
    ],
  });
  qc.setQueryData(['courses', 'c1', 'answer-keys'], {
    keys: keys.map((questionId) => ({
      questionId,
      correctAnswer: { value: true },
      explanation: null,
      source: null,
    })),
  });
  function Probe() {
    api = usePracticeMistake();
    return null;
  }
  act(
    () =>
      void create(
        <QueryClientProvider client={qc}>
          <Probe />
        </QueryClientProvider>,
      ),
  );
};
const practice = async (value: boolean) => {
  let r: unknown;
  await act(async () => {
    r = await api
      .mutateAsync({
        questionId: 'q1',
        key: 'k1',
        body: { answer: { type: 'TRUE_FALSE', questionId: 'q1', value } },
      })
      .catch((e: unknown) => e);
  });
  return r;
};
const items = () => qc.getQueryData<MistakesResponse>(['mistakes', 'all'])!.items;

beforeEach(() => {
  jest.clearAllMocks();
  mockApiFetch.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'mất mạng'));
  setOutboxSink(sink);
});
afterEach(() => {
  setOutboxSink(null);
  qc.clear();
});

it('đúng lần đầu: chuỗi 1, chưa khép, xếp hàng với đúng key', async () => {
  setup(['q1']);
  expect(await practice(true)).toMatchObject({
    isCorrect: true,
    correctStreak: 1,
    resolved: false,
  });
  expect(items()[0]).toMatchObject({ correctStreak: 1 });
  expect(sink).toHaveBeenCalledWith(
    expect.objectContaining({ eventId: 'k1', path: '/api/v1/reviews/mistakes/q1' }),
  );
});

it('đúng lần hai liên tiếp: khép và rời kho', async () => {
  setup(['q1'], 1);
  expect(await practice(true)).toMatchObject({ resolved: true });
  expect(items().map((i) => i.question.id)).toEqual(['q2']);
});

it('sai: xoá chuỗi, tăng số lần sai', async () => {
  setup(['q1'], 1);
  expect(await practice(false)).toMatchObject({
    isCorrect: false,
    correctStreak: 0,
    resolved: false,
  });
  expect(items()[0]).toMatchObject({ wrongCount: 2, correctStreak: 0 });
});

it('khoá của câu này chưa tải: báo cần tải khoá, không xếp hàng', async () => {
  setup([]);
  expect(await practice(true)).toMatchObject({ message: 'Khoá học của câu này chưa tải về máy.' });
  expect(sink).not.toHaveBeenCalled();
});
