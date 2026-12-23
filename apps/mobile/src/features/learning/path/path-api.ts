import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CoursePath, UpdateUserPrefsInput, UserPrefs } from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { useAiConsent } from '@/features/ai/ai-consent';
import { useAfterSpend } from '@/features/credits/credits-api';
import { anyGenerating } from './path-logic';

const GENERATING_POLL_MS = 4000;

/** Lộ trình chương → bài kèm strength (G1/G4). Hỏi lại khi còn chương đang sinh. */
export function useCoursePath(courseId: string | null) {
  return useQuery({
    queryKey: ['courses', courseId, 'path'],
    queryFn: ({ signal }) => apiFetch<CoursePath>(`/api/v1/courses/${courseId}/path`, { signal }),
    enabled: Boolean(courseId),
    refetchInterval: (q) =>
      q.state.data && anyGenerating(q.state.data) ? GENERATING_POLL_MS : false,
  });
}

export function usePrefs() {
  return useQuery({
    queryKey: ['me', 'prefs'],
    queryFn: ({ signal }) => apiFetch<UserPrefs>('/api/v1/auth/me/prefs', { signal }),
  });
}

export function usePatchPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateUserPrefsInput) =>
      apiFetch<UserPrefs>('/api/v1/auth/me/prefs', { method: 'PATCH', body }),
    onSuccess: (prefs) => qc.setQueryData(['me', 'prefs'], prefs),
  });
}

/** Sinh bài cho một chương (G2). Lộ trình chuyển sang GENERATING rồi tự hỏi lại. */
export function useGenerateUnit(courseId: string | null) {
  const qc = useQueryClient();
  const consent = useAiConsent();
  const afterSpend = useAfterSpend();
  return useMutation({
    mutationFn: async (unitId: string) => {
      await consent();
      return apiFetch(`/api/v1/ai/units/${unitId}/generate`, { method: 'POST' });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['courses', courseId, 'path'] }),
    onSettled: (_job, error) => afterSpend(error),
  });
}
