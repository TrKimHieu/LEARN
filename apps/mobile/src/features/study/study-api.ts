import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Bookmark,
  BookmarkList,
  Concept,
  ConceptDeckResult,
  ConceptList,
  SaveBookmarkInput,
  StudyCalendar,
  StudyStats,
} from '@/contracts';
import { apiFetch } from '@/lib/api-client';

export function useConcepts(courseId: string | null | undefined) {
  return useQuery({
    queryKey: ['courses', courseId, 'concepts'],
    queryFn: ({ signal }) =>
      apiFetch<ConceptList>(`/api/v1/courses/${courseId}/concepts`, { signal }),
    enabled: Boolean(courseId),
  });
}

/** Thuật ngữ để gợi ý trong câu hỏi; chưa tải được thì câu hỏi vẫn hiện bình thường. */
export function useTermHints(courseId: string | undefined): readonly Concept[] | undefined {
  return useConcepts(courseId).data?.concepts;
}

export function useMakeConceptDeck(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<ConceptDeckResult>(`/api/v1/courses/${courseId}/concepts/deck`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['decks'] });
      void qc.invalidateQueries({ queryKey: ['flashcards'] });
    },
  });
}

export function useStudyStats() {
  return useQuery({
    queryKey: ['progress', 'stats'],
    queryFn: ({ signal }) => apiFetch<StudyStats>('/api/v1/progress/stats', { signal }),
  });
}

/** Lịch học một năm gần nhất. Khoá dưới `progress` để học xong là làm mới. */
export function useStudyCalendar() {
  return useQuery({
    queryKey: ['progress', 'calendar'],
    queryFn: ({ signal }) => apiFetch<StudyCalendar>('/api/v1/progress/calendar', { signal }),
  });
}

export function useBookmarks() {
  return useQuery({
    queryKey: ['bookmarks'],
    queryFn: ({ signal }) => apiFetch<BookmarkList>('/api/v1/bookmarks', { signal }),
  });
}

/** Mục đã lưu của một bài học hoặc câu hỏi. */
export const findBookmark = (
  list: readonly Bookmark[] | undefined,
  lessonId: string,
  questionId?: string,
) => list?.find((b) => b.lessonId === lessonId && b.questionId === (questionId ?? null));

export function useSaveBookmark() {
  const qc = useQueryClient();
  return useMutation({
    // Mất mạng thì báo ngay, không treo nút chờ có mạng lại.
    networkMode: 'always',
    mutationFn: (body: SaveBookmarkInput) =>
      apiFetch<Bookmark>('/api/v1/bookmarks', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookmarks'] }),
  });
}

export function useRemoveBookmark() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: (id: string) => apiFetch(`/api/v1/bookmarks/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookmarks'] }),
  });
}
