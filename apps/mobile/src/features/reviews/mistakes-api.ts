import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { MistakesResponse, PracticeMistakeInput, PracticeMistakeResult } from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { checkLocally } from '@/lib/offline/local-grade';
import { isNetworkError, QUEUED_MUTATION, queueOrSend } from '@/lib/offline/outbox';
import { tr } from '@/i18n';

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

class NotDownloadedError extends Error {
  constructor() {
    super(tr('Khoá học của câu này chưa tải về máy.'));
  }
}

/** Như `nextMistake` của server: đúng ngần này lần liên tiếp thì khép. */
const RESOLVE_STREAK = 2;

/**
 * Luyện một câu lỗi sai. `key` riêng mỗi lượt: gửi lại cùng lượt thì server phát lại kết quả cũ. Mất mạng
 * thì chấm bằng đáp án đã tải và xếp lượt luyện vào hàng chờ.
 */
export function usePracticeMistake() {
  const qc = useQueryClient();
  return useMutation({
    ...QUEUED_MUTATION,
    mutationFn: async ({
      questionId,
      key,
      body,
    }: {
      questionId: string;
      key: string;
      body: PracticeMistakeInput;
    }): Promise<PracticeMistakeResult & { pending?: boolean }> => {
      const path = `/api/v1/reviews/mistakes/${encodeURIComponent(questionId)}`;
      const local = checkLocally(qc, body.answer);
      const send = () =>
        apiFetch<PracticeMistakeResult>(path, {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': key },
        }).catch((err: unknown) => {
          // Không chấm được thì không xếp hàng: người học chưa thấy kết quả sẽ bấm lại.
          if (isNetworkError(err) && !local) throw new NotDownloadedError();
          throw err;
        });
      const sent = local
        ? await queueOrSend({ method: 'POST', path, body, eventId: key }, send)
        : await send();
      if (sent) return sent;
      return { ...local!, ...advanceLocally(qc, questionId, local!.isCorrect), pending: true };
    },
    onSettled: (result) => {
      if (result?.pending) return;
      void qc.invalidateQueries({ queryKey: ['mistakes'] });
      // Đúng thì hồi 1 tim.
      void qc.invalidateQueries({ queryKey: ['progress', 'game'] });
    },
  });
}

/** Ghi lượt luyện vào kho lỗi sai trên máy trong lúc chờ gửi. */
function advanceLocally(qc: QueryClient, questionId: string, isCorrect: boolean) {
  const lists = qc.getQueriesData<MistakesResponse>({ queryKey: ['mistakes'] });
  const item = lists.flatMap(([, d]) => d?.items ?? []).find((i) => i.question.id === questionId);
  const correctStreak = isCorrect ? (item?.correctStreak ?? 0) + 1 : 0;
  const resolved = correctStreak >= RESOLVE_STREAK;
  qc.setQueriesData<MistakesResponse>(
    { queryKey: ['mistakes'] },
    (old) =>
      old && {
        items: old.items.flatMap((i) => {
          if (i.question.id !== questionId) return [i];
          return resolved
            ? []
            : [{ ...i, correctStreak, wrongCount: i.wrongCount + (isCorrect ? 0 : 1) }];
        }),
      },
  );
  return { correctStreak, resolved };
}
