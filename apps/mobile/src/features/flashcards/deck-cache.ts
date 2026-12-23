import type { QueryClient } from '@tanstack/react-query';
import {
  sm2,
  type CreateDeckInput,
  type CreateFlashcardInput,
  type DeckDetailResponse,
  type DeckListResponse,
  type DeckSummary,
  type DueFlashcardsResponse,
  type Flashcard,
  type PatchDeckInput,
  type PatchFlashcardInput,
  type ReviewGrade,
} from '@/contracts';

/**
 * Áp thao tác đang nằm trong hàng chờ lên cache, để bộ thẻ trên máy đúng ngay khi chưa tới được máy chủ.
 * Gửi xong hàng chờ thì mọi query được tải lại, nên bản trên máy chỉ là bản tạm.
 */
const DAY = 86_400_000;
const DUE_LIMIT = 50;
const EASE_START = 2.5;
const nowIso = () => new Date().toISOString();

const detailOf = (qc: QueryClient, deckId: string) =>
  qc.getQueryData<DeckDetailResponse>(['decks', deckId]);

function setList(qc: QueryClient, change: (decks: DeckSummary[]) => DeckSummary[]) {
  qc.setQueryData<DeckListResponse>(['decks'], (old) => old && { decks: change(old.decks) });
}

function dueOf(cards: readonly Flashcard[]): DueFlashcardsResponse {
  const now = Date.now();
  const sorted = [...cards].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const due = sorted.filter((c) => Date.parse(c.dueAt) <= now);
  return {
    cards: due.slice(0, DUE_LIMIT),
    dueCount: due.length,
    nextDueAt: sorted.find((c) => Date.parse(c.dueAt) > now)?.dueAt ?? null,
  };
}

/** Ghi lại một bộ và mọi số đếm suy ra từ nó. `cards = null`: bộ đã xoá. */
function writeDeck(qc: QueryClient, deckId: string, cards: Flashcard[] | null) {
  const due = dueOf(cards ?? []);
  const old = detailOf(qc, deckId);
  if (cards && old) {
    const deck: DeckSummary = {
      ...old.deck,
      cardCount: cards.length,
      newCount: cards.filter((c) => !c.lastReviewedAt).length,
      learningCount: cards.filter((c) => c.lastReviewedAt).length,
      dueCount: due.dueCount,
      updatedAt: nowIso(),
    };
    qc.setQueryData<DeckDetailResponse>(['decks', deckId], { deck, cards });
    qc.setQueryData<DueFlashcardsResponse>(['decks', deckId, 'due'], due);
    setList(qc, (decks) => decks.map((d) => (d.id === deckId ? deck : d)));
  } else {
    qc.removeQueries({ queryKey: ['decks', deckId] });
    setList(qc, (decks) => decks.filter((d) => d.id !== deckId));
  }
  const total = qc.getQueryData<DeckListResponse>(['decks'])?.decks.reduce((n, d) => n + d.dueCount, 0);
  for (const key of [['decks', 'all', 'due'], ['decks', 'due-count']]) {
    qc.setQueryData<DueFlashcardsResponse>(key, (prev) => {
      if (!prev) return prev;
      const merged = [...prev.cards.filter((c) => c.deckId !== deckId), ...due.cards];
      return {
        ...prev,
        cards: merged.sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, DUE_LIMIT),
        dueCount: total ?? merged.length,
      };
    });
  }
}

/** Bộ chứa thẻ, tìm trong các bộ đã có trên máy. */
function deckOfCard(qc: QueryClient, cardId: string): DeckDetailResponse | undefined {
  return qc
    .getQueriesData<DeckDetailResponse>({ queryKey: ['decks'], predicate: (q) => q.queryKey.length === 2 })
    .map(([, data]) => data)
    .find((d) => Array.isArray(d?.cards) && d.deck && d.cards.some((c) => c.id === cardId));
}

function changeCard(qc: QueryClient, cardId: string, change: (c: Flashcard) => Flashcard | null) {
  const from = deckOfCard(qc, cardId);
  const card = from?.cards.find((c) => c.id === cardId);
  if (!from || !card) return;
  const next = change(card);
  if (next && next.deckId === from.deck.id) {
    writeDeck(qc, from.deck.id, from.cards.map((c) => (c.id === cardId ? next : c)));
    return;
  }
  writeDeck(qc, from.deck.id, from.cards.filter((c) => c.id !== cardId));
  const to = next && detailOf(qc, next.deckId);
  if (next && to) writeDeck(qc, to.deck.id, [...to.cards, next]);
}

export function addDeckLocally(qc: QueryClient, input: CreateDeckInput & { id: string }): DeckSummary {
  const at = nowIso();
  const deck: DeckSummary = {
    id: input.id, title: input.title, courseId: input.courseId ?? null,
    cardCount: 0, newCount: 0, learningCount: 0, dueCount: 0, createdAt: at, updatedAt: at,
  };
  setList(qc, (decks) => [deck, ...decks]);
  qc.setQueryData<DeckDetailResponse>(['decks', deck.id], { deck, cards: [] });
  return deck;
}

export function patchDeckLocally(qc: QueryClient, deckId: string, input: PatchDeckInput) {
  setList(qc, (decks) => decks.map((d) => (d.id === deckId ? { ...d, ...input } : d)));
  qc.setQueryData<DeckDetailResponse>(
    ['decks', deckId],
    (old) => old && { ...old, deck: { ...old.deck, ...input } },
  );
}

export function removeDeckLocally(qc: QueryClient, deckId: string) {
  writeDeck(qc, deckId, null);
}

export function addCardLocally(
  qc: QueryClient,
  deckId: string,
  input: CreateFlashcardInput & { id: string },
): Flashcard {
  const at = nowIso();
  const card: Flashcard = {
    id: input.id, deckId, front: input.front, back: input.back, dueAt: at,
    intervalDays: 0, repetitions: 0, lastReviewedAt: null, createdAt: at, updatedAt: at,
  };
  const deck = detailOf(qc, deckId);
  if (deck) writeDeck(qc, deckId, [...deck.cards, card]);
  return card;
}

export function patchCardLocally(qc: QueryClient, cardId: string, input: PatchFlashcardInput) {
  changeCard(qc, cardId, (c) => ({ ...c, ...input, updatedAt: nowIso() }));
}

export function removeCardLocally(qc: QueryClient, cardId: string) {
  changeCard(qc, cardId, () => null);
}

/** Lịch ôn tạm: danh sách thẻ không kèm hệ số dễ nên dùng hệ số ban đầu; máy chủ tính lại khi nhận. */
export function reviewCardLocally(qc: QueryClient, cardId: string, grade: ReviewGrade, reviewedAt: string) {
  changeCard(qc, cardId, (c) => {
    const { intervalDays, repetitions } = sm2(
      { easeFactor: EASE_START, intervalDays: c.intervalDays, repetitions: c.repetitions, lapses: 0 },
      grade,
    );
    const dueAt = new Date(Date.parse(reviewedAt) + intervalDays * DAY).toISOString();
    return { ...c, intervalDays, repetitions, dueAt, lastReviewedAt: reviewedAt };
  });
}

/** Tải sẵn mọi bộ thẻ khi có mạng, để mất mạng vẫn mở, sửa và ôn được bộ chưa từng mở. */
export async function warmDecks(
  qc: QueryClient,
  fetchJson: <T>(path: string) => Promise<T>,
): Promise<void> {
  const get = <T,>(queryKey: readonly unknown[], path: string) =>
    qc.fetchQuery({ queryKey, queryFn: () => fetchJson<T>(path), staleTime: 60 * 60_000, networkMode: 'always' });
  const { decks } = await get<DeckListResponse>(['decks'], '/api/v1/decks');
  await get(['decks', 'all', 'due'], `/api/v1/flashcards/due?limit=${DUE_LIMIT}`);
  for (const d of decks) await get(['decks', d.id], `/api/v1/decks/${d.id}/cards`);
}
