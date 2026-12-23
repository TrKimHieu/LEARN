import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AiJobSummary, GenerateLessonsInput } from '@learn/contracts';
import { apiFetch } from '@/lib/api-client';
import { refreshCourseData, refreshCredits } from '@/lib/query-refresh';
import { findActiveGenerateJob, isActiveJobStatus } from './ai-job-active';
import { latestPartialJob } from './ai-job-outcome';
import { track } from '@/lib/analytics';

const courseJobsKey = (courseId: string) => ['ai', 'jobs', 'course', courseId];

interface CourseJobs {
  active: AiJobSummary | null;
  lastPartial: AiJobSummary | null;
}

export function useGenerateLessons(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GenerateLessonsInput = {}) =>
      apiFetch<AiJobSummary>(`/api/v1/ai/courses/${courseId}/generate-lessons`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (job) => {
      track('lessons_generated');
      queryClient.setQueryData<CourseJobs>(courseJobsKey(courseId), {
        active: job,
        lastPartial: null,
      });
      queryClient.invalidateQueries({ queryKey: ['courses', courseId, 'lessons'] });
    },
    onSettled: () => refreshCredits(queryClient),
  });
}

/**
 * Job đang chạy của khóa học, lấy từ server vì state của trang mất khi F5 hoặc chuyển trang.
 * Chỉ đọc lúc mở trang: nếu đọc lại khi đang theo dõi, job vừa xong sẽ rời danh sách và panel tiến
 * độ biến mất trước khi kịp báo kết quả. Job xong lúc người dùng ở trang khác thì làm mới ở đây.
 */
export function useCourseJobs(courseId: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: courseJobsKey(courseId),
    queryFn: async (): Promise<CourseJobs> => {
      const { jobs } = await apiFetch<{ jobs: AiJobSummary[] }>(
        `/api/v1/ai/jobs?courseId=${courseId}`,
      );
      const active = findActiveGenerateJob(jobs);
      if (!active && queryClient.getQueryData<CourseJobs>(courseJobsKey(courseId))?.active) {
        void refreshCourseData(queryClient);
      }
      return { active, lastPartial: latestPartialJob(jobs) };
    },
    enabled: Boolean(courseId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
}

/** Người dùng rời panel tiến độ: bỏ theo dõi và lấy lại dữ liệu mà job đã làm thay đổi. */
export function useFinishAiJob(courseId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.setQueryData<CourseJobs>(courseJobsKey(courseId), (old) => ({
      active: null,
      lastPartial: old?.lastPartial ?? null,
    }));
    void queryClient.invalidateQueries({ queryKey: courseJobsKey(courseId) });
    return refreshCourseData(queryClient);
  };
}

/** Theo dõi 1 AIJob — poll 2s trong lúc QUEUED/RUNNING, dừng poll khi đã xong (HANDBOOK §7.4 fallback). */
export function useAiJob(jobId: string | null) {
  return useQuery({
    queryKey: ['ai', 'jobs', jobId],
    queryFn: () => apiFetch<AiJobSummary>(`/api/v1/ai/jobs/${jobId}`),
    enabled: jobId !== null,
    refetchInterval: (query) => (isActiveJobStatus(query.state.data?.status) ? 2000 : false),
  });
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
