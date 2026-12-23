import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CheckAnswerInput,
  CheckResult,
  ExerciseRead,
  SubmissionResult,
  SubmitExerciseInput,
} from '@/contracts';
import { randomUUID } from 'expo-crypto';
import { apiFetch } from '@/lib/api-client';
import { answerKeysKey } from '@/lib/offline/course-download';
import { applyLocalResult, checkLocally, gradeLocally, type LocalSubmission } from '@/lib/offline/local-grade';
import { isNetworkError, QUEUED_MUTATION, queueOrSend } from '@/lib/offline/outbox';

/**
 * Cùng endpoint và query key với `useExercise`/`useSubmitExercise` trong
 * `apps/web/src/features/learning/learning-api.ts` — chỉ khác chỗ đặt file.
 */

/** `exerciseId` rỗng = bài tập đầu tiên của bài học. */
export function useExercise(lessonId: string, exerciseId = '') {
  return useQuery({
    queryKey: ['lessons', lessonId, 'exercise', exerciseId || 'first'],
    queryFn: ({ signal }) =>
      apiFetch<ExerciseRead>(
        `/api/v1/lessons/${lessonId}/exercise${exerciseId ? `?exerciseId=${encodeURIComponent(exerciseId)}` : ''}`,
        { signal },
      ),
    enabled: Boolean(lessonId),
    retry: false, // 404 hợp lệ khi lesson chưa có exercise
  });
}

/** `sessionKey`: phiên chấm từng câu dùng một key cho cả phiên, nên bấm "Thử lại" sau lỗi nộp không lưu thêm lượt. */
export function useSubmitExercise(courseId: string, lessonId: string, sessionKey?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    ...QUEUED_MUTATION,
    /**
     * Mỗi lượt bấm "Nộp bài" một key. Mất mạng thì lượt nộp vào hàng chờ với đúng key đó, nên nếu
     * lần đầu thật ra đã tới server, lần gửi lại chỉ nhận lại kết quả cũ. Đã xếp hàng thì trả điểm máy tự
     * chấm (`pending`), hoặc `undefined` khi khoá chưa tải về máy.
     */
    mutationFn: async (input: SubmitExerciseInput): Promise<LocalSubmission | undefined> => {
      const path = `/api/v1/lessons/${lessonId}/exercise/submit`;
      const key = sessionKey ?? randomUUID();
      const sent = await queueOrSend({ method: 'POST', path, body: input, eventId: key }, () =>
        apiFetch<SubmissionResult>(path, {
          method: 'POST',
          body: input,
          headers: { 'Idempotency-Key': key },
        }),
      );
      if (sent) return sent;
      const exercise = queryClient
        .getQueriesData<ExerciseRead>({ queryKey: ['lessons', lessonId, 'exercise'] })
        .map(([, data]) => data)
        .find((e) => e && (!input.exerciseId || e.id === input.exerciseId));
      return (exercise && gradeLocally(queryClient, exercise, input.answers)) ?? undefined;
    },
    onSuccess: (result) => {
      if (!result) return;
      if (result.pending) {
        applyLocalResult(queryClient, courseId, lessonId, result);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'exercise'] });
      void queryClient.invalidateQueries({ queryKey: ['courses', courseId, 'lessons'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

/**
 * Chấm một câu, không lưu gì (spec web 4.4, contracts 1.8.0). Mất mạng thì chấm bằng đáp án đã tải cùng
 * khoá; khoá chưa tải thì báo lỗi mạng.
 */
export function useCheckAnswer(lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    ...QUEUED_MUTATION,
    mutationFn: async (input: CheckAnswerInput) => {
      try {
        return await apiFetch<CheckResult>(`/api/v1/lessons/${encodeURIComponent(lessonId)}/exercise/check`, {
          method: 'POST',
          body: input,
        });
      } catch (err) {
        const local = isNetworkError(err) ? checkLocally(queryClient, input.answer) : null;
        if (!local) throw err;
        return local;
      }
    },
  });
}

/** Khoá có đáp án trên máy: chấm được cả khi mất mạng. */
export function useGradesOffline(courseId: string): boolean {
  return useQuery({ queryKey: answerKeysKey(courseId), queryFn: skipToken }).data !== undefined;
}
