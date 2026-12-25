import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import type { DeckDetailResponse, DeckListResponse } from '@/contracts';
import { ApiClientError } from '@/lib/api-client';
import { useDeleteCard, usePatchDeck } from '../flashcards-api';

/** Thấy kết quả trước khi máy chủ trả lời; máy chủ từ chối thì trở về như cũ. */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: (...a: unknown[]) => mockApiFetch(...a),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));

const AT = '2026-01-01T00:00:00.000Z';
const card = (id: string) => ({
  id, deckId: 'd1', front: id, back: 'nghĩa', dueAt: AT, intervalDays: 0, repetitions: 0,
  lastReviewedAt: null, createdAt: AT, updatedAt: AT,
});
const deck = {
  id: 'd1', title: 'Cũ', courseId: null, cardCount: 2, newCount: 2, learningCount: 0, dueCount: 2,
  createdAt: AT, updatedAt: AT,
};

let qc: QueryClient;
const probe = <T,>(useHook: () => T): { current: T } => {
  const out = {} as { current: T };
  function Probe() {
    out.current = useHook();
    return null;
  }
  act(() => void create(<QueryClientProvider client={qc}><Probe /></QueryClientProvider>));
  return out;
};
const ids = () => qc.getQueryData<DeckDetailResponse>(['decks', 'd1'])!.cards.map((c) => c.id);
const title = () => qc.getQueryData<DeckListResponse>(['decks'])!.decks[0]!.title;

let reject: (e: Error) => void;
beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(['decks'], { decks: [deck] });
  qc.setQueryData(['decks', 'd1'], { deck, cards: [card('a'), card('b')] });
  mockApiFetch.mockReset();
  mockApiFetch.mockReturnValue(new Promise((_, r) => (reject = r)));
});
afterEach(() => qc.clear());

/** Máy chủ từ chối, rồi chờ tới khi hook báo lỗi: chờ một nhịp cố định thì máy CI chậm hỏng test. */
const refuse = async (h: { current: { error: Error | null } }) => {
  reject(new ApiClientError(500, undefined, 'Máy chủ lỗi'));
  for (let i = 0; i < 200 && !h.current.error; i++)
    await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
};

it('xoá thẻ', async () => {
  const h = probe(useDeleteCard);
  await act(async () => h.current.mutate('a'));
  expect(ids()).toEqual(['b']);
  await refuse(h);
  expect(ids()).toEqual(['a', 'b']);
  expect(h.current.error?.message).toBe('Máy chủ lỗi');
});

it('đổi tên bộ', async () => {
  const h = probe(() => usePatchDeck('d1'));
  await act(async () => h.current.mutate({ title: 'Mới' }));
  expect(title()).toBe('Mới');
  await refuse(h);
  expect(title()).toBe('Cũ');
});
