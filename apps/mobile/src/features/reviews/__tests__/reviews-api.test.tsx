import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { ReviewQueueResponse } from '@/contracts';
import { ApiClientError } from '@/lib/api-client';
import { setOutboxSink } from '@/lib/offline/outbox';
import { useSubmitReview } from '../reviews-api';

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => {
  const actual = jest.requireActual('@/lib/api-client');
  return { ...actual, apiFetch: (...a: unknown[]) => mockApiFetch(...a) };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => 'key-1' }));

const card = (id: string) => ({
  kind: 'question' as const,
  questionId: id,
  prompt: `P ${id}`,
  type: 'SHORT',
  answerText: `A ${id}`,
  explanation: null,
  courseId: 'c',
  courseTitle: 'C',
  lessonId: 'l',
  lessonTitle: 'L',
  dueAt: '2026-11-09T00:00:00.000Z',
  intervalDays: 1,
  repetitions: 1,
});
const flash = {
  kind: 'flashcard' as const,
  id: 'f1',
  deckId: 'd',
  deckTitle: 'D',
  front: 'F',
  back: 'B',
  dueAt: '2026-11-09T00:00:00.000Z',
};
const due: ReviewQueueResponse = {
  items: [card('q1'), card('q2'), flash],
  dueCount: 3,
  nextDueAt: null,
};

let api: ReturnType<typeof useSubmitReview>;
let tree: ReactTestRenderer;
let qc: QueryClient;
function Probe() {
  const v = useSubmitReview();
  useEffect(() => {
    api = v;
  });
  return null;
}
beforeEach(() => {
  jest.clearAllMocks();
  qc = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  qc.setQueryData(['reviews', 'queue'], due);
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
  setOutboxSink(null);
});

const cached = () => qc.getQueryData<ReviewQueueResponse>(['reviews', 'queue'])!;
const ids = () => cached().items.map((i) => (i.kind === 'question' ? i.questionId : i.id));

it('sends grade, reviewedAt and Idempotency-Key, drops the card from cache and invalidates', async () => {
  mockApiFetch.mockResolvedValue({ questionId: 'q1', applied: true });
  const spy = jest.spyOn(qc, 'invalidateQueries');
  await act(async () => {
    await api.mutateAsync({ kind: 'question', id: 'q1', grade: 'GOOD' });
  });
  const [path, init] = mockApiFetch.mock.calls[0];
  expect(path).toBe('/api/v1/reviews/q1');
  expect(init.method).toBe('POST');
  expect(init.headers).toEqual({ 'Idempotency-Key': 'key-1' });
  expect(init.body.grade).toBe('GOOD');
  expect(new Date(init.body.reviewedAt).toISOString()).toBe(init.body.reviewedAt);
  expect(ids()).toEqual(['q2', 'f1']);
  expect(cached().dueCount).toBe(2);
  expect(spy).toHaveBeenCalledWith({ queryKey: ['reviews'] });
});

it('queues on network error with the same key, still drops the card, no invalidate', async () => {
  mockApiFetch.mockRejectedValue(new ApiClientError(0, undefined, 'offline'));
  const sink = jest.fn().mockResolvedValue(undefined);
  setOutboxSink(sink);
  const spy = jest.spyOn(qc, 'invalidateQueries');
  let res: unknown = 'x';
  await act(async () => {
    res = await api.mutateAsync({ kind: 'question', id: 'q1', grade: 'AGAIN' });
  });
  expect(res).toBeUndefined();
  expect(sink).toHaveBeenCalledWith(
    expect.objectContaining({ method: 'POST', path: '/api/v1/reviews/q1', eventId: 'key-1' }),
  );
  expect(ids()).toEqual(['q2', 'f1']);
  expect(cached().dueCount).toBe(2);
  expect(spy).not.toHaveBeenCalled();
});

it('keeps the card when the server rejects', async () => {
  mockApiFetch.mockRejectedValue(new ApiClientError(500, undefined, 'boom'));
  await act(async () => {
    await api.mutateAsync({ kind: 'question', id: 'q1', grade: 'HARD' }).catch(() => undefined);
  });
  expect(cached().items).toHaveLength(3);
});

it('flashcard goes to cards/:id/review (online and queued offline), drops only that card', async () => {
  mockApiFetch.mockRejectedValue(new ApiClientError(0, undefined, 'offline'));
  const sink = jest.fn().mockResolvedValue(undefined);
  setOutboxSink(sink);
  await act(async () => {
    await api.mutateAsync({ kind: 'flashcard', id: 'f1', grade: 'GOOD' });
  });
  expect(mockApiFetch.mock.calls[0][0]).toBe('/api/v1/cards/f1/review');
  expect(sink).toHaveBeenCalledWith(
    expect.objectContaining({ path: '/api/v1/cards/f1/review', eventId: 'key-1' }),
  );
  expect(ids()).toEqual(['q1', 'q2']);
  expect(cached().dueCount).toBe(2);
});
