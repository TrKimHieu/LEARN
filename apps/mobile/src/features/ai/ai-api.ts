import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { aiJobStreamEventSchema, type AiJobSummary, type GenerateLessonsInput } from '@/contracts';
import { refreshCredits, useAfterSpend } from '@/features/credits/credits-api';
import { apiFetch } from '@/lib/api-client';
import { openEventStream } from '@/lib/event-stream';
import { useAiConsent } from './ai-consent';

const ACTIVE = new Set(['QUEUED', 'RUNNING']);

export function useGenerateLessons(courseId: string) {
  const queryClient = useQueryClient();
  const consent = useAiConsent();
  const afterSpend = useAfterSpend();
  return useMutation({
    mutationFn: async (input: GenerateLessonsInput = {}) => {
      await consent();
      return apiFetch<AiJobSummary>(`/api/v1/ai/courses/${courseId}/generate-lessons`, {
        method: 'POST',
        body: input,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['courses', courseId, 'lessons'] });
    },
    onSettled: (_job, error) => afterSpend(error),
  });
}

const POLL_MS = 2_000;
/** Đang có stream vẫn hỏi lại thưa, phòng khi kết nối chết mà máy không báo. */
const STREAM_POLL_MS = 15_000;
const RECONNECT_MS = 10_000;

/** Nối stream tiến độ của job, tự nối lại khi đứt; `setLive` báo đang nhận trực tiếp hay không. */
function useJobStream(
  jobId: string | null,
  active: boolean,
  setLive: (live: boolean) => void,
): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!jobId || !active) return;
    const key = ['ai', 'jobs', jobId];
    let retry: ReturnType<typeof setTimeout> | undefined;
    let close = () => {};
    const connect = () => {
      close = openEventStream(`/api/v1/ai/jobs/${jobId}/stream`, {
        open: () => setLive(true),
        data: (payload) => {
          const ev = parseEvent(payload);
          if (!ev) return;
          // Kết thúc thì đọc lại bản đầy đủ (lỗi, phần thiếu); stream chỉ mang tiến độ.
          if (!ACTIVE.has(ev.status)) return void queryClient.invalidateQueries({ queryKey: key });
          queryClient.setQueryData<AiJobSummary>(key, (job) =>
            job && ACTIVE.has(job.status)
              ? {
                  ...job,
                  status: ev.status,
                  progress: Math.max(job.progress, ev.progress ?? 0),
                  progressLabel: ev.label ?? job.progressLabel,
                }
              : job,
          );
        },
        close: () => {
          setLive(false);
          retry = setTimeout(connect, RECONNECT_MS);
        },
      });
    };
    connect();
    return () => {
      clearTimeout(retry);
      close();
      setLive(false);
    };
  }, [jobId, active, queryClient, setLive]);
}

function parseEvent(payload: string) {
  try {
    return aiJobStreamEventSchema.safeParse(JSON.parse(payload)).data ?? null;
  } catch {
    return null;
  }
}

/** Theo dõi 1 AIJob: nhận tiến độ trực tiếp qua SSE, đứt thì hỏi lại 2 giây một lần. */
export function useAiJob(jobId: string | null) {
  const [live, setLive] = useState(false);
  const query = useQuery({
    queryKey: ['ai', 'jobs', jobId],
    queryFn: ({ signal }) => apiFetch<AiJobSummary>(`/api/v1/ai/jobs/${jobId}`, { signal }),
    enabled: jobId !== null,
    refetchInterval: (q) =>
      ACTIVE.has(q.state.data?.status ?? '') ? (live ? STREAM_POLL_MS : POLL_MS) : false,
  });
  useJobStream(jobId, ACTIVE.has(query.data?.status ?? ''), setLive);
  return query;
}

export function useCancelAiJob(jobId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<AiJobSummary>(`/api/v1/ai/jobs/${jobId}/cancel`, { method: 'POST' }),
    onSuccess: (data) => {
      queryClient.setQueryData(['ai', 'jobs', jobId], data);
      void refreshCredits(queryClient);
    },
  });
}

interface PartialFailure {
  node: string;
  errors: string[];
}

/**
 * Rút danh sách phần thất bại từ `error.detail` của AIJob (job SUCCEEDED kèm `PARTIAL_FAILURES`).
 * Port nguyên văn `apps/web/src/features/ai/ai-job-partial.ts`: kiểm từng lớp, hình dạng lạ thì
 * coi như không có phần thất bại, không làm hỏng màn hình.
 */
export function partialFailuresOf(error: { code: string; detail: unknown } | null | undefined) {
  if (error?.code !== 'PARTIAL_FAILURES') return [];
  const detail = error.detail;
  if (typeof detail !== 'object' || detail === null) return [];
  const list = (detail as { partialFailures?: unknown }).partialFailures;
  if (!Array.isArray(list)) return [];

  return list.flatMap((item): PartialFailure[] => {
    if (typeof item !== 'object' || item === null) return [];
    const { node, errors } = item as { node?: unknown; errors?: unknown };
    if (typeof node !== 'string') return [];
    return [
      {
        node,
        errors: Array.isArray(errors)
          ? errors.filter((e): e is string => typeof e === 'string')
          : [],
      },
    ];
  });
}
