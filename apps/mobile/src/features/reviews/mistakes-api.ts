import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MistakesResponse, PracticeMistakeInput, PracticeMistakeResult } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

/** Kho lỗi sai (G4): câu chưa khép, sai nhiều rồi sai gần đây trước. */
export function useMistakes(courseId?: string) {
  return useQuery({
    queryKey: ['mistakes', courseId ?? 'all'],
    queryFn: ({ signal }) =>
      apiFetch<MistakesResponse>(
        `/api/v1/reviews/mistakes${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`,
        { signal },
      ),
  });
}

/** Luyện một câu lỗi sai. `key` riêng mỗi lượt: gửi lại cùng lượt thì server phát lại kết quả cũ. */
export function usePracticeMistake() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      questionId,
      key,
      body,
    }: {
      questionId: string;
      key: string;
      body: PracticeMistakeInput;
    }) =>
      apiFetch<PracticeMistakeResult>(
        `/api/v1/reviews/mistakes/${encodeURIComponent(questionId)}`,
        {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': key },
        },
      ),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['mistakes'] });
      // Đúng thì hồi 1 tim.
      void qc.invalidateQueries({ queryKey: ['progress', 'game'] });
    },
  });
}
