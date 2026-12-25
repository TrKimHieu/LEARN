import {
  useIsFetching,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';
import { fuzzyMatch } from '@/contracts';
import type {
  AcceptFlashcardDraftsInput,
  AcceptFlashcardDraftsResult,
  AiJobDetail,
  AiJobSummary,
  DocumentList,
  FlashcardDraftList,
  GenerateFlashcardsFromTextInput,
  GenerateFlashcardsInput,
  LessonSummary,
  PatchFlashcardDraftInput,
  CourseSummary,
  CreateDeckInput,
  CreateFlashcardInput,
  DeckDetailResponse,
  DeckListResponse,
  DeckSummary,
  DueFlashcardsResponse,
  Flashcard,
  FlashcardReviewResult,
  FlashcardAnswerCheck,
  PatchDeckInput,
  PatchFlashcardInput,
  SubmitFlashcardReviewInput,
} from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { useAiConsent } from '@/features/ai/ai-consent';
import { refreshCredits, useAfterSpend } from '@/features/credits/credits-api';
import { isNetworkError, QUEUED_MUTATION, queueOrSend } from '@/lib/offline/outbox';
import {
  addCardLocally,
  addDeckLocally,
  patchCardLocally,
  patchDeckLocally,
  removeCardLocally,
  removeDeckLocally,
  reviewCardLocally,
} from './deck-cache';

/**
 * Bộ thẻ tự tạo (W1, ADR 005): tách khỏi ôn câu hỏi bài tập (`features/reviews`).
 * Cùng endpoint và khoá cache với web. Một khoá gốc `['decks']` phủ danh sách và chi tiết.
 */
const DECKS = ['decks'] as const;

export function useDecks() {
  return useQuery({
    queryKey: DECKS,
    queryFn: ({ signal }) => apiFetch<DeckListResponse>('/api/v1/decks', { signal }),
  });
}

export function useDeck(deckId: string) {
  return useQuery({
    queryKey: [...DECKS, deckId],
    queryFn: ({ signal }) =>
      apiFetch<DeckDetailResponse>(`/api/v1/decks/${encodeURIComponent(deckId)}/cards`, { signal }),
    enabled: Boolean(deckId),
  });
}

/**
 * Thao tác trên bộ thẻ: gửi ngay, mất mạng thì vào hàng chờ và `local` áp luôn lên cache. Còn thao tác chờ
 * gửi thì xếp sau chúng, vì có thể đang sửa thẻ mà máy chủ chưa biết.
 *
 * `optimistic`: áp `local` ngay khi bấm, máy chủ từ chối thì trả cache về như cũ. Chỉ dùng cho thao tác
 * mà áp `local` hai lần vẫn ra một kết quả.
 */
function useDeckMutation<V, T, P = V>(
  prepare: (input: V) => P,
  request: (input: P) => { method: 'POST' | 'PATCH' | 'DELETE'; path: string; body?: unknown },
  local: (client: QueryClient, input: P) => T,
  optimistic = false,
) {
  const client = useQueryClient();
  return useMutation({
    ...QUEUED_MUTATION,
    onMutate: async (raw: V) => {
      if (!optimistic) return undefined;
      // Lượt tải đang dở mà về sau sẽ ghi đè bản vừa sửa.
      await client.cancelQueries({ queryKey: DECKS });
      const before = client.getQueriesData({ queryKey: DECKS });
      local(client, prepare(raw));
      return before;
    },
    onError: (_error, _raw, before) => {
      if (!before) return;
      before.forEach(([key, data]) => client.setQueryData(key, data));
      void client.invalidateQueries({ queryKey: DECKS });
    },
    mutationFn: async (raw: V): Promise<T> => {
      const input = prepare(raw);
      const req = request(input);
      let queued = true;
      const sent = await queueOrSend({ ...req, ordered: true }, async () => {
        const res = await apiFetch<T>(req.path, { method: req.method, body: req.body });
        queued = false;
        return res;
      });
      if (queued) return local(client, input);
      // Bỏ khỏi cache trước, để lượt làm mới bên dưới không hỏi lại bộ vừa xoá.
      if (req.method === 'DELETE') local(client, input);
      void client.invalidateQueries({ queryKey: DECKS });
      return sent as T;
    },
  });
}

const same = <V>(input: V) => input;
/** `id` đặt trên máy: gửi lại từ hàng chờ không tạo bản thứ hai, và sửa tiếp được trước khi có mạng. */
const withId = <V extends object>(input: V) => ({ id: randomUUID(), ...input });
const deckPath = (id: string) => `/api/v1/decks/${encodeURIComponent(id)}`;
const cardPath = (id: string) => `/api/v1/cards/${encodeURIComponent(id)}`;

export function useCreateDeck() {
  return useDeckMutation(
    (input: CreateDeckInput) => withId(input),
    (body) => ({ method: 'POST', path: '/api/v1/decks', body }),
    addDeckLocally,
  );
}

export function usePatchDeck(deckId: string) {
  return useDeckMutation<PatchDeckInput, unknown>(
    same,
    (body) => ({ method: 'PATCH', path: deckPath(deckId), body }),
    (client, input) => patchDeckLocally(client, deckId, input),
    true,
  );
}

export function useDeleteDeck(deckId: string) {
  return useDeckMutation<void, unknown>(
    same,
    () => ({ method: 'DELETE', path: deckPath(deckId) }),
    (client) => removeDeckLocally(client, deckId),
  );
}

export function useCreateCard(deckId: string) {
  return useDeckMutation(
    (input: CreateFlashcardInput) => withId(input),
    (body) => ({ method: 'POST', path: `${deckPath(deckId)}/cards`, body }),
    (client, input) => addCardLocally(client, deckId, input),
  );
}

export function usePatchCard() {
  return useDeckMutation<PatchFlashcardInput & { cardId: string }, unknown>(
    same,
    ({ cardId, ...body }) => ({ method: 'PATCH', path: cardPath(cardId), body }),
    (client, { cardId, ...input }) => patchCardLocally(client, cardId, input),
  );
}

export function useDeleteCard() {
  return useDeckMutation<string, unknown>(
    same,
    (cardId) => ({ method: 'DELETE', path: cardPath(cardId) }),
    removeCardLocally,
    true,
  );
}

/** Khoá học để gắn bộ thẻ; khoá cache riêng vì feature này không import feature courses. */
export function useCourseOptions() {
  return useQuery({
    queryKey: ['course-options'],
    queryFn: ({ signal }) =>
      apiFetch<{ courses: CourseSummary[] }>('/api/v1/workspace', { signal }),
  });
}

/**
 * Thẻ đến hạn cho phiên ôn: một bộ, hoặc mọi bộ khi `deckId = null` ("Ôn hôm nay" của thẻ).
 * Phiên chụp danh sách lúc mở; được persist nên mở lại khi mất mạng vẫn ôn được.
 */
export function useDueCards(deckId: string | null) {
  return useQuery({
    queryKey: [...DECKS, deckId ?? 'all', 'due'],
    queryFn: ({ signal }) =>
      apiFetch<DueFlashcardsResponse>(
        deckId
          ? `/api/v1/decks/${encodeURIComponent(deckId)}/due?limit=50`
          : '/api/v1/flashcards/due?limit=50',
        { signal },
      ),
    // Thẻ đến hạn theo giờ, không theo thao tác: mỗi lần mở phiên đều hỏi lại.
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Số thẻ đến hạn của mọi bộ, cho huy hiệu tab và Tổng quan. */
export function useDueCardCount() {
  return useQuery({
    queryKey: [...DECKS, 'due-count'],
    queryFn: ({ signal }) =>
      apiFetch<DueFlashcardsResponse>('/api/v1/flashcards/due?limit=1', { signal }),
    select: (d) => d.dueCount,
    refetchInterval: 60_000,
  });
}

/**
 * Gửi Mức nhớ. Key và giờ chấm do phiên giữ nguyên, nên gửi lại sau lỗi mạng hay từ outbox vẫn chỉ
 * ghi một lần. `undefined` = đã xếp hàng chờ mạng.
 */
export function useSubmitCardReview() {
  const client = useQueryClient();
  return useMutation({
    ...QUEUED_MUTATION,
    mutationFn: ({
      cardId,
      key,
      ...body
    }: SubmitFlashcardReviewInput & { cardId: string; key: string }) => {
      const path = `/api/v1/cards/${encodeURIComponent(cardId)}/review`;
      return queueOrSend<FlashcardReviewResult>(
        { method: 'POST', path, body, eventId: key, ordered: true },
        () =>
          apiFetch<FlashcardReviewResult>(path, {
            method: 'POST',
            body,
            headers: { 'Idempotency-Key': key },
          }),
      );
    },
    onSuccess: (result, { cardId, grade, reviewedAt }) => {
      if (!result) {
        reviewCardLocally(client, cardId, grade, reviewedAt);
        return;
      }
      // Trên stack native, danh sách bộ và chi tiết bộ vẫn mount dưới phiên ôn: làm tươi ngay để số đếm
      // đúng khi quay lại. Danh sách thẻ đến hạn chỉ đánh dấu cũ; phiên đang mở đã chụp danh sách riêng.
      void client.invalidateQueries({
        queryKey: DECKS,
        refetchType: 'none',
        predicate: (q) => q.queryKey.at(-1) === 'due',
      });
      void client.invalidateQueries({ queryKey: ['progress', 'game'] });
      return client.invalidateQueries({
        queryKey: DECKS,
        predicate: (q) => q.queryKey.at(-1) !== 'due',
      });
    },
  });
}

/** So đáp án nói/gõ với mặt sau thẻ; chỉ là gợi ý, không ghi gì lên server. Mất mạng thì so chữ trên máy. */
export function useCheckCardAnswer() {
  return useMutation({
    ...QUEUED_MUTATION,
    mutationFn: ({ cardId, text, back }: { cardId: string; text: string; back: string }) =>
      apiFetch<FlashcardAnswerCheck>(`/api/v1/cards/${encodeURIComponent(cardId)}/check`, {
        method: 'POST',
        body: { text },
      }).catch((err: unknown): FlashcardAnswerCheck => {
        if (!isNetworkError(err)) throw err;
        return { verdict: fuzzyMatch(text, [back]) ? 'match' : 'miss', similarity: null };
      }),
  });
}

// ── W2: AI sinh thẻ và duyệt Thẻ nháp (cùng endpoint với web) ──
export function useCourseLessons(courseId: string) {
  return useQuery({
    queryKey: ['flashcard-source', 'lessons', courseId],
    queryFn: ({ signal }) =>
      apiFetch<{ lessons: LessonSummary[] }>(`/api/v1/courses/${courseId}/lessons`, { signal }),
    enabled: Boolean(courseId),
  });
}

export function useCourseDocuments(courseId: string) {
  return useQuery({
    queryKey: ['flashcard-source', 'documents', courseId],
    queryFn: ({ signal }) =>
      apiFetch<{ documents: DocumentList[] }>(`/api/v1/courses/${courseId}/documents`, { signal }),
    enabled: Boolean(courseId),
  });
}

const ACTIVE_JOB = ['ai', 'flashcard-active'] as const;
const ACTIVE = new Set(['QUEUED', 'RUNNING']);

/**
 * Lượt sinh thẻ chưa báo kết quả. Giữ ngoài màn sinh thẻ: người dùng rời màn thì tab Thẻ vẫn theo dõi
 * được, và mở lại màn không trả credit lần hai. Mở lại app thì hỏi máy chủ, như `useLessonJob`.
 */
export function useActiveFlashcardJob(): string | null {
  const client = useQueryClient();
  return (
    useQuery<string | null>({
      queryKey: ACTIVE_JOB,
      queryFn: async ({ signal }) => {
        const { jobs } = await apiFetch<{ jobs: AiJobSummary[] }>('/api/v1/ai/jobs', { signal });
        const running = jobs.find((j) => j.type === 'GENERATE_FLASHCARDS' && ACTIVE.has(j.status));
        return client.getQueryData<string | null>(ACTIVE_JOB) ?? running?.id ?? null;
      },
      gcTime: Infinity,
    }).data ?? null
  );
}

/** Đang hỏi máy chủ còn lượt nào chạy không: chưa cho sinh, kẻo trả credit hai lần. */
export const useCheckingFlashcardJob = () => useIsFetching({ queryKey: ACTIVE_JOB }) > 0;

/** Dừng lượt hỏi máy chủ đang dở, kẻo câu trả lời cũ ghi đè. */
function setActiveJob(client: QueryClient, id: string | null) {
  void client.cancelQueries({ queryKey: ACTIVE_JOB });
  client.setQueryData(ACTIVE_JOB, id);
}

export function useClearActiveFlashcardJob() {
  const client = useQueryClient();
  return () => setActiveJob(client, null);
}

function useStartFlashcardJob<V>(path: string) {
  const client = useQueryClient();
  const consent = useAiConsent();
  const afterSpend = useAfterSpend();
  return useMutation({
    onSuccess: (job) => setActiveJob(client, job.id),
    onSettled: (_job, error) => afterSpend(error),
    mutationFn: async (body: V) => {
      await consent();
      return apiFetch<AiJobDetail>(path, { method: 'POST', body });
    },
  });
}

export const useGenerateFlashcards = (courseId: string) =>
  useStartFlashcardJob<GenerateFlashcardsInput>(
    `/api/v1/ai/courses/${courseId}/generate-flashcards`,
  );

/** Tạo thẻ thẳng từ chữ trích trên máy, không cần khoá học. */
export const useGenerateFlashcardsFromText = () =>
  useStartFlashcardJob<GenerateFlashcardsFromTextInput>('/api/v1/ai/generate-flashcards');

/** Theo dõi job sinh thẻ: hỏi lại tới khi có kết quả, rồi làm mới thẻ chờ duyệt và số credit. */
export function useFlashcardJob(jobId: string | null) {
  const client = useQueryClient();
  const job = useQuery({
    queryKey: ['ai', 'flashcard-job', jobId],
    queryFn: ({ signal }) => apiFetch<AiJobDetail>(`/api/v1/ai/jobs/${jobId}`, { signal }),
    enabled: jobId !== null,
    refetchInterval: ({ state: { data } }) =>
      !data ? 4000 : ACTIVE.has(data.status) ? 1500 : false,
  });
  const status = job.data?.status;
  useEffect(() => {
    if (!status || ACTIVE.has(status)) return;
    void client.invalidateQueries({ queryKey: [...DECKS, 'drafts'] });
    void refreshCredits(client);
    // Hỏng thì giữ lại, để tab Thẻ còn báo cho người đã rời màn.
    if (status !== 'FAILED') setActiveJob(client, null);
  }, [status, client]);
  return job;
}

export function useCancelFlashcardJob(jobId: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<AiJobDetail>(`/api/v1/ai/jobs/${jobId}/cancel`, { method: 'POST' }),
    onSuccess: (data) => {
      client.setQueryData(['ai', 'flashcard-job', jobId], data);
      void refreshCredits(client);
    },
  });
}

export function useDrafts(aiJobId?: string) {
  return useQuery({
    queryKey: [...DECKS, 'drafts', aiJobId ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<FlashcardDraftList>(
        aiJobId ? `/api/v1/flashcards/drafts?aiJobId=${aiJobId}` : '/api/v1/flashcards/drafts',
        { signal },
      ),
  });
}

export function usePatchDraft() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: PatchFlashcardDraftInput & { id: string }) =>
      apiFetch(`/api/v1/flashcards/drafts/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: [...DECKS, 'drafts'] }),
  });
}

export function useDeleteDraft() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/flashcards/drafts/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: [...DECKS, 'drafts'] }),
  });
}

/** Giới hạn của máy chủ cho một lần thêm. */
const ACCEPT_MAX = 100;

export function useAcceptDrafts() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ draftIds, ...target }: AcceptFlashcardDraftsInput) => {
      const send = (from: number, to: Omit<AcceptFlashcardDraftsInput, 'draftIds'>) =>
        apiFetch<AcceptFlashcardDraftsResult>('/api/v1/flashcards/drafts/accept', {
          method: 'POST',
          body: { draftIds: draftIds.slice(from, from + ACCEPT_MAX), ...to },
        });
      const res = await send(0, target);
      for (let i = ACCEPT_MAX; i < draftIds.length; i += ACCEPT_MAX)
        await send(i, { deckId: res.deckId });
      return res;
    },
    // Thẻ mới đến hạn ngay: số đếm của bộ và điều hướng đổi theo.
    onSettled: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}
