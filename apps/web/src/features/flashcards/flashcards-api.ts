import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AcceptFlashcardDraftsInput,
  AcceptFlashcardDraftsResult,
  AiJobDetail,
  CourseSummary,
  CreateDeckInput,
  CreateFlashcardInput,
  DeckDetailResponse,
  DeckListResponse,
  DeckSummary,
  DocumentList,
  DueFlashcardsResponse,
  Flashcard,
  FlashcardDraftList,
  GenerateFlashcardsInput,
  LessonSummary,
  PatchFlashcardDraftInput,
  PatchDeckInput,
  PatchFlashcardInput,
  ReviewQueueResponse,
  SubmitFlashcardReviewInput,
} from '@learn/contracts';
import { defaultDeckTitle } from './draft-target';
import { refreshCredits } from '@/lib/query-refresh';
import { apiFetch } from '@/lib/api-client';
import { track } from '@/lib/analytics';

/** Một khóa gốc `['decks']` phủ danh sách và chi tiết: đổi thẻ thì số đếm của bộ cũng đổi. */
const DECKS = ['decks'] as const;
export const DUE_COUNT_KEY = [...DECKS, 'due-count'] as const;

export function useDecks() {
  return useQuery({
    queryKey: DECKS,
    queryFn: () => apiFetch<DeckListResponse>('/api/v1/decks'),
  });
}

export function useDeck(deckId: string) {
  return useQuery({
    queryKey: [...DECKS, deckId],
    queryFn: () => apiFetch<DeckDetailResponse>(`/api/v1/decks/${deckId}/cards`),
    enabled: Boolean(deckId),
  });
}

export function useCreateDeck() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDeckInput) =>
      apiFetch<DeckSummary>('/api/v1/decks', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

/** Gắn bộ vừa tạo từ thẻ nháp vào khoá nguồn (chưa biết `deckId` lúc dựng hook). */
export function useAttachDeckToCourse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ deckId, courseId }: { deckId: string; courseId: string }) =>
      apiFetch<DeckSummary>(`/api/v1/decks/${deckId}`, { method: 'PATCH', body: { courseId } }),
    onSettled: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

export function usePatchDeck(deckId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PatchDeckInput) =>
      apiFetch<DeckSummary>(`/api/v1/decks/${deckId}`, { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

export function useDeleteDeck(deckId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/decks/${deckId}`, { method: 'DELETE' }),
    onSuccess: () => {
      // Bỏ khỏi cache trước khi làm mới để không hỏi lại một bộ đã xóa.
      client.removeQueries({ queryKey: [...DECKS, deckId] });
      return client.invalidateQueries({ queryKey: DECKS });
    },
  });
}

export function useCreateCard(deckId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFlashcardInput) =>
      apiFetch<Flashcard>(`/api/v1/decks/${deckId}/cards`, { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

export function usePatchCard() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ cardId, ...input }: PatchFlashcardInput & { cardId: string }) =>
      apiFetch<Flashcard>(`/api/v1/cards/${cardId}`, { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

export function useDeleteCard() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (cardId: string) => apiFetch(`/api/v1/cards/${cardId}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

/**
 * Danh sách khóa học để gắn bộ thẻ. Khóa cache riêng (`['course-options']`) vì feature này
 * không được import feature courses (ranh giới feature).
 */
export function useCourseOptions() {
  return useQuery({
    queryKey: ['course-options'],
    queryFn: () => apiFetch<{ courses: CourseSummary[] }>('/api/v1/workspace'),
  });
}

/**
 * Thẻ đến hạn cho phiên ôn: một bộ, hoặc mọi bộ khi `deckId = null` (Ôn hôm nay). Phiên chụp danh sách
 * lúc mở, nên không tự hỏi lại khi quay lại tab và không giữ cache sau khi rời màn: lần ôn sau luôn
 * lấy danh sách mới.
 */
export function useDueCards(deckId: string | null, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...DECKS, deckId ?? 'all', 'due'],
    queryFn: () =>
      apiFetch<DueFlashcardsResponse>(
        deckId ? `/api/v1/decks/${deckId}/due?limit=50` : '/api/v1/flashcards/due?limit=50',
      ),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Hàng đợi "Ôn tập" chung (flashcard + câu hỏi), server đã trộn và cắt 20. */
export function useReviewQueue(enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...DECKS, 'queue'],
    queryFn: () => apiFetch<ReviewQueueResponse>('/api/v1/reviews/queue'),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Số thẻ đến hạn của mọi bộ cho điều hướng và dashboard; làm tươi mỗi phút và khi quay lại tab. */
export function useDueCount() {
  return useQuery({
    queryKey: DUE_COUNT_KEY,
    // Không dùng /reviews/queue: poll mỗi phút sẽ sinh lịch câu hỏi và tải cả 20 thẻ chỉ để lấy một số.
    queryFn: () => apiFetch<DueFlashcardsResponse>('/api/v1/flashcards/due?limit=1'),
    select: (d) => d.dueCount,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useSubmitReview() {
  const client = useQueryClient();
  return useMutation({
    // `kind: 'question'` (hàng đợi chung) chấm câu hỏi bài tập; còn lại là flashcard.
    mutationFn: ({
      cardId,
      key,
      kind,
      ...input
    }: SubmitFlashcardReviewInput & {
      cardId: string;
      key: string;
      kind?: 'flashcard' | 'question';
    }) =>
      apiFetch<unknown>(
        kind === 'question'
          ? `/api/v1/reviews/${encodeURIComponent(cardId)}`
          : `/api/v1/cards/${cardId}/review`,
        { method: 'POST', body: input, headers: { 'Idempotency-Key': key } },
      ),
    // Số đếm (danh sách bộ, điều hướng) làm tươi ngay; danh sách thẻ đang ôn thì không đụng tới.
    onSuccess: () => {
      track('review_submitted');
      void client.invalidateQueries({ queryKey: DUE_COUNT_KEY });
      // Chuỗi ngày và mascot ở màn Học đổi ngay sau lượt ôn đầu tiên trong ngày.
      void client.invalidateQueries({ queryKey: ['progress', 'overview'] });
      return client.invalidateQueries({ queryKey: DECKS, refetchType: 'none' });
    },
  });
}

// ── Sinh thẻ bằng AI và duyệt Thẻ nháp ────────────────────────────────────────────────────────
// Nguồn (bài học, tài liệu) lấy qua endpoint của khóa học; không import feature courses/learning
// (ranh giới feature), nên khóa cache riêng.
export function useCourseLessons(courseId: string) {
  return useQuery({
    queryKey: ['flashcard-source', 'lessons', courseId],
    queryFn: () => apiFetch<{ lessons: LessonSummary[] }>(`/api/v1/courses/${courseId}/lessons`),
    enabled: Boolean(courseId),
  });
}

export function useCourseDocuments(courseId: string) {
  return useQuery({
    queryKey: ['flashcard-source', 'documents', courseId],
    queryFn: () => apiFetch<{ documents: DocumentList[] }>(`/api/v1/courses/${courseId}/documents`),
    enabled: Boolean(courseId),
  });
}

export function useGenerateFlashcards(courseId: string) {
  const client = useQueryClient();
  return useMutation({
    onSettled: () => refreshCredits(client),
    mutationFn: (input: GenerateFlashcardsInput) =>
      apiFetch<AiJobDetail>(`/api/v1/ai/courses/${courseId}/generate-flashcards`, {
        method: 'POST',
        body: input,
      }),
  });
}

const ACTIVE = new Set(['QUEUED', 'RUNNING']);

/** Theo dõi job sinh thẻ: hỏi lại mỗi 1,5 giây khi còn chạy, dừng khi đã xong. */
export function useFlashcardJob(jobId: string | null) {
  return useQuery({
    queryKey: ['ai', 'flashcard-job', jobId],
    queryFn: () => apiFetch<AiJobDetail>(`/api/v1/ai/jobs/${jobId}`),
    enabled: jobId !== null,
    refetchInterval: (query) => (ACTIVE.has(query.state.data?.status ?? '') ? 1500 : false),
  });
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
    queryFn: () =>
      apiFetch<FlashcardDraftList>(
        aiJobId ? `/api/v1/flashcards/drafts?aiJobId=${aiJobId}` : '/api/v1/flashcards/drafts',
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

export function useAcceptDrafts() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: AcceptFlashcardDraftsInput) =>
      apiFetch<AcceptFlashcardDraftsResult>('/api/v1/flashcards/drafts/accept', {
        method: 'POST',
        body: input,
      }),
    // Thẻ mới đến hạn ngay: số đếm của bộ và điều hướng đổi theo.
    onSuccess: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}

/**
 * Lưu một thẻ vào bộ gắn khoá `courseId` (bộ đầu tiên của khoá); chưa có bộ thì tạo bộ mang tên
 * khoá. Dùng cho "Lưu thành thẻ" ở câu sai.
 */
export function useSaveCardToCourse(courseId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (card: CreateFlashcardInput) => {
      const { decks } = await client.fetchQuery({
        queryKey: DECKS,
        queryFn: () => apiFetch<DeckListResponse>('/api/v1/decks'),
      });
      let deckId = decks.find((d) => d.courseId === courseId)?.id;
      if (!deckId) {
        const { courses } = await client.fetchQuery({
          queryKey: ['course-options'],
          queryFn: () => apiFetch<{ courses: CourseSummary[] }>('/api/v1/workspace'),
        });
        const title = defaultDeckTitle(courses.find((c) => c.id === courseId)?.title ?? null);
        deckId = (await apiFetch<DeckSummary>('/api/v1/decks', { method: 'POST', body: { title, courseId } })).id;
      }
      return apiFetch<Flashcard>(`/api/v1/decks/${deckId}/cards`, { method: 'POST', body: card });
    },
    onSettled: () => client.invalidateQueries({ queryKey: DECKS }),
  });
}
