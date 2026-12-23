import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import type { DeckDetailResponse, DeckListResponse, DueFlashcardsResponse, Flashcard } from '@/contracts';
import { ApiClientError } from '@/lib/api-client';
import { setOutboxSink, type OutboxRequest } from '@/lib/offline/outbox';
import {
  useCheckCardAnswer,
  useCreateCard,
  useCreateDeck,
  useDeleteCard,
  useDeleteDeck,
  usePatchCard,
  usePatchDeck,
  useSubmitCardReview,
} from '../flashcards-api';

/** TẠO, SỬA, ÔN THẺ KHI MẤT MẠNG (OFF-11): thấy kết quả ngay, thao tác nằm trong hàng chờ. */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }));

const PAST = '2026-01-01T00:00:00.000Z';
const card = (id: string, deckId = 'd1', dueAt = PAST): Flashcard => ({
  id, deckId, front: id, back: 'nghĩa', dueAt, intervalDays: 0, repetitions: 0, lastReviewedAt: null,
  createdAt: PAST, updatedAt: PAST,
});
const deck = (id: string, cardCount: number) => ({
  id, title: id, courseId: null, cardCount, newCount: cardCount, learningCount: 0, dueCount: cardCount,
  createdAt: PAST, updatedAt: PAST,
});

let qc: QueryClient;
let queued: OutboxRequest[];
const probe = <T,>(useHook: () => T): { current: T } => {
  const out = {} as { current: T };
  function Probe() {
    out.current = useHook();
    return null;
  }
  act(() => void create(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));
  return out;
};
const run = async <T,>(fn: () => Promise<T>): Promise<T> => {
  let r!: T;
  await act(async () => { r = await fn(); });
  return r;
};
const list = () => qc.getQueryData<DeckListResponse>(['decks'])!.decks;
const detail = (id = 'd1') => qc.getQueryData<DeckDetailResponse>(['decks', id])!;
const due = (key: unknown[]) => qc.getQueryData<DueFlashcardsResponse>(['decks', ...key])!;

beforeEach(() => {
  queued = [];
  qc = new QueryClient();
  qc.setQueryData(['decks'], { decks: [deck('d1', 1), deck('d2', 1)] });
  qc.setQueryData(['decks', 'd1'], { deck: deck('d1', 1), cards: [card('a')] });
  qc.setQueryData(['decks', 'd2'], { deck: deck('d2', 1), cards: [card('z', 'd2')] });
  qc.setQueryData(['decks', 'all', 'due'], { cards: [card('a'), card('z', 'd2')], dueCount: 2, nextDueAt: null });
  qc.setQueryData(['decks', 'due-count'], { cards: [card('a')], dueCount: 2, nextDueAt: null });
  mockApiFetch.mockReset();
  mockApiFetch.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'mất mạng'));
  setOutboxSink(async (r) => void queued.push(r));
});
afterEach(() => {
  setOutboxSink(null);
  qc.clear();
});

it('tạo bộ rồi thêm thẻ: mở được ngay, id trên máy trùng id gửi đi', async () => {
  const newDeck = probe(useCreateDeck);
  const made = await run(() => newDeck.current.mutateAsync({ title: 'Mới' }));
  expect(list()[0]).toMatchObject({ id: made.id, title: 'Mới', cardCount: 0 });
  const add = probe(() => useCreateCard(made.id));
  const c = await run(() => add.current.mutateAsync({ front: 'cat', back: 'mèo' }));
  expect(detail(made.id).cards).toEqual([expect.objectContaining({ id: c.id, front: 'cat' })]);
  expect(list()[0]).toMatchObject({ cardCount: 1, newCount: 1, dueCount: 1 });
  expect(due(['all', 'due'])).toMatchObject({ dueCount: 3 });
  expect(due([made.id, 'due']).cards.map((x) => x.id)).toEqual([c.id]);
  expect(due(['due-count']).dueCount).toBe(3);
  expect(queued.map((q) => [q.method, q.path])).toEqual([
    ['POST', '/api/v1/decks'],
    ['POST', `/api/v1/decks/${made.id}/cards`],
  ]);
  expect(queued.map((q) => (q.body as { id: string }).id)).toEqual([made.id, c.id]);
});

it('sửa thẻ', async () => {
  const h = probe(usePatchCard);
  await run(() => h.current.mutateAsync({ cardId: 'a', front: 'A', back: 'B' }));
  expect(detail().cards[0]).toMatchObject({ id: 'a', front: 'A', back: 'B' });
  expect(due(['all', 'due']).cards.find((c) => c.id === 'a')).toMatchObject({ front: 'A' });
  expect(queued[0]).toMatchObject({ method: 'PATCH', path: '/api/v1/cards/a', body: { front: 'A', back: 'B' } });
});

it('chuyển thẻ sang bộ khác', async () => {
  const h = probe(usePatchCard);
  await run(() => h.current.mutateAsync({ cardId: 'a', deckId: 'd2' }));
  expect(detail('d1').cards).toEqual([]);
  expect(detail('d2').cards.map((c) => [c.id, c.deckId])).toEqual([['z', 'd2'], ['a', 'd2']]);
  expect(list().map((d) => d.cardCount)).toEqual([0, 2]);
  expect(due(['all', 'due']).dueCount).toBe(2);
});

it('xoá thẻ', async () => {
  const h = probe(useDeleteCard);
  await run(() => h.current.mutateAsync('a'));
  expect(detail().cards).toEqual([]);
  expect(list()[0]).toMatchObject({ cardCount: 0, dueCount: 0 });
  expect(due(['all', 'due']).cards.map((c) => c.id)).toEqual(['z']);
});

it('đổi tên và xoá bộ', async () => {
  const rename = probe(() => usePatchDeck('d1'));
  await run(() => rename.current.mutateAsync({ title: 'Tên mới' }));
  expect(list()[0]?.title).toBe('Tên mới');
  expect(detail().deck.title).toBe('Tên mới');
  const del = probe(() => useDeleteDeck('d1'));
  await run(() => del.current.mutateAsync());
  expect(list().map((d) => d.id)).toEqual(['d2']);
  expect(detail()).toBeUndefined();
  expect(due(['all', 'due'])).toMatchObject({ dueCount: 1 });
});

it('ôn xong một thẻ lúc offline: thẻ không đến hạn lại ngay', async () => {
  const h = probe(useSubmitCardReview);
  await run(() =>
    h.current.mutateAsync({ cardId: 'a', grade: 'GOOD', reviewedAt: new Date().toISOString(), key: 'k' }),
  );
  expect(detail().cards[0]).toMatchObject({ repetitions: 1, intervalDays: 1 });
  expect(list()[0]).toMatchObject({ dueCount: 0, learningCount: 1, newCount: 0 });
  expect(due(['all', 'due']).cards.map((c) => c.id)).toEqual(['z']);
});

it('so đáp án nói bằng máy khi mất mạng', async () => {
  const h = probe(useCheckCardAnswer);
  const ask = (text: string) => run(() => h.current.mutateAsync({ cardId: 'a', text, back: 'con mèo' }));
  expect(await ask('Con meo')).toMatchObject({ verdict: 'match' });
  expect(await ask('con chó')).toMatchObject({ verdict: 'miss' });
});

it('có mạng: gửi thẳng kèm id và lấy lại dữ liệu từ máy chủ', async () => {
  mockApiFetch.mockResolvedValue(deck('srv', 0));
  const spy = jest.spyOn(qc, 'invalidateQueries');
  const h = probe(useCreateDeck);
  expect(await run(() => h.current.mutateAsync({ title: 'X' }))).toMatchObject({ id: 'srv' });
  expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/decks', expect.objectContaining({
    body: { id: expect.any(String), title: 'X' },
  }));
  expect(queued).toEqual([]);
  expect(spy).toHaveBeenCalledWith({ queryKey: ['decks'] });
});
