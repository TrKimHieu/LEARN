import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { AiJobSummary } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

const RUNNING = new Set(['QUEUED', 'RUNNING']);

/**
 * Job sinh bài đang chạy của khoá, dùng chung cho màn Học và màn khoá. Mở lại app thì hỏi máy chủ:
 * mất dấu job đang chạy, người dùng sẽ bấm sinh lần nữa và mất credit hai lần.
 */
export function useLessonJob(courseId: string, enabled = true) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['ai', 'lesson-job', courseId],
    queryFn: async ({ signal }) => {
      const { jobs } = await apiFetch<{ jobs: AiJobSummary[] }>(
        `/api/v1/ai/jobs?courseId=${courseId}`,
        { signal },
      );
      // Đang theo dõi job nào thì giữ job đó tới khi màn tiến độ báo xong.
      const watching = client.getQueryData<string | null>(['ai', 'lesson-job', courseId]);
      const running = jobs.find((j) => j.type === 'GENERATE_LESSONS' && RUNNING.has(j.status));
      return watching ?? running?.id ?? null;
    },
    enabled: enabled && Boolean(courseId),
  });
  const setJobId = useCallback(
    (id: string | null) => {
      void client.cancelQueries({ queryKey: ['ai', 'lesson-job', courseId] });
      client.setQueryData(['ai', 'lesson-job', courseId], id);
      // Xong job: bài học, lộ trình và số bài của khoá đều đổi.
      if (id === null) void client.invalidateQueries({ queryKey: ['courses'] });
    },
    [client, courseId],
  );
  return { jobId: query.data ?? null, checking: query.isLoading, setJobId };
}
