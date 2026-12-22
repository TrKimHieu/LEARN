import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminMetrics,
  AdminUser,
  AdminCourse,
  AdminAdjustCreditsInput,
  AdminCreditOrder,
  AdminAiJobList,
  AdminAiJobDetail,
  AuditLogEntry,
} from '@learn/contracts';
import type { AdminFeedbackSummary } from '@learn/contracts';
import { apiFetch } from '@/lib/api-client';

export function useAdminMetrics() {
  return useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: () => apiFetch<AdminMetrics>('/api/v1/admin/metrics'),
  });
}

export function useAdminUsers(q?: string) {
  return useQuery({
    queryKey: ['admin', 'users', q ?? ''],
    queryFn: () =>
      apiFetch<{ users: AdminUser[] }>(
        `/api/v1/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      ),
  });
}

export function useAdminCourses(q?: string) {
  return useQuery({
    queryKey: ['admin', 'courses', q ?? ''],
    queryFn: () =>
      apiFetch<{ courses: AdminCourse[] }>(
        `/api/v1/admin/courses${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      ),
  });
}

export function useAdminCreditOrders(status?: string) {
  return useQuery({
    queryKey: ['admin', 'credit-orders', status ?? ''],
    queryFn: () =>
      apiFetch<{ orders: AdminCreditOrder[] }>(
        `/api/v1/admin/credit-orders${status ? `?status=${status}` : ''}`,
      ),
  });
}

export function useSettleCreditOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/credit-orders/${id}/settle`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export function useAdjustCredits() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, ...body }: AdminAdjustCreditsInput & { userId: string }) =>
      apiFetch(`/api/v1/admin/users/${userId}/credits`, { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export function useAdminAiJobs(status?: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', status ?? ''],
    queryFn: () =>
      apiFetch<{ jobs: AdminAiJobList[] }>(
        `/api/v1/admin/ai-jobs${status ? `?status=${status}` : ''}`,
      ),
  });
}

export function useAdminAiJobDetail(jobId: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', jobId],
    queryFn: () => apiFetch<AdminAiJobDetail>(`/api/v1/admin/ai-jobs/${jobId}`),
  });
}

export function useAiJobAuditLog(jobId: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', jobId, 'audit-log'],
    queryFn: () =>
      apiFetch<{ entries: AuditLogEntry[] }>(`/api/v1/admin/ai-jobs/${jobId}/audit-log`),
  });
}

export function useRetryAiJob(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<AdminAiJobList>(`/api/v1/admin/ai-jobs/${jobId}/retry`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'ai-jobs'] });
    },
  });
}

export function useAdminFeedback() {
  return useQuery({
    queryKey: ['admin', 'feedback'],
    queryFn: () => apiFetch<AdminFeedbackSummary>('/api/v1/admin/feedback'),
  });
}
