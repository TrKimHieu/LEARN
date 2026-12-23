import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminAiJobDetail,
  AdminAiJobList,
  AdminCourse,
  AdminMetrics,
  AdminCreditOrder,
  AdminUser,
  AuditLogEntry,
} from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { humanizeCode } from '@/lib/format';

/**
 * Quản trị bản rút gọn (chỉ ADMIN) — port một phần `apps/web/src/features/admin/admin-api.ts`,
 * cùng endpoint và query key. Server chặn thật bằng `RolesGuard`; app chỉ ẩn giao diện.
 */
export function useAdminMetrics() {
  return useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: ({ signal }) => apiFetch<AdminMetrics>('/api/v1/admin/metrics', { signal }),
  });
}

export function useAdminAiJobs(status?: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', status ?? ''],
    queryFn: ({ signal }) =>
      apiFetch<{ jobs: AdminAiJobList[] }>(
        `/api/v1/admin/ai-jobs${status ? `?status=${status}` : ''}`,
        { signal },
      ),
  });
}

export function useAdminAiJobDetail(jobId: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', jobId],
    queryFn: ({ signal }) => apiFetch<AdminAiJobDetail>(`/api/v1/admin/ai-jobs/${jobId}`, { signal }),
    enabled: Boolean(jobId),
  });
}

export function useAiJobAuditLog(jobId: string) {
  return useQuery({
    queryKey: ['admin', 'ai-jobs', jobId, 'audit-log'],
    queryFn: ({ signal }) =>
      apiFetch<{ entries: AuditLogEntry[] }>(`/api/v1/admin/ai-jobs/${jobId}/audit-log`, { signal }),
    enabled: Boolean(jobId),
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

/** Nhãn — chép từ `apps/web/src/features/admin/status-chip.tsx` (không đổ enum thô ra màn hình). */
const STATUS_LABELS: Record<string, string> = {
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang chạy',
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  CANCELLED: 'Đã hủy',
};
const JOB_TYPE_LABELS: Record<string, string> = {
  EXTRACT_DOCUMENT: 'Trích xuất tài liệu',
  GENERATE_LESSONS: 'Sinh bài học',
  REGENERATE_LESSON: 'Sinh lại một bài',
  GENERATE_UNIT: 'Sinh một chương',
};

export function statusLabel(status: string) {
  return STATUS_LABELS[status] ?? humanizeCode(status);
}

export function jobTypeLabel(type: string) {
  return JOB_TYPE_LABELS[type] ?? humanizeCode(type);
}

// ── W6: danh bạ quản trị (cùng endpoint và khoá cache với web) ──
export function useAdminUsers(q?: string) {
  return useQuery({
    queryKey: ['admin', 'users', q ?? ''],
    queryFn: ({ signal }) =>
      apiFetch<{ users: AdminUser[] }>(
        `/api/v1/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`,
        { signal },
      ),
  });
}

export function useAdminCourses(q?: string) {
  return useQuery({
    queryKey: ['admin', 'courses', q ?? ''],
    queryFn: ({ signal }) =>
      apiFetch<{ courses: AdminCourse[] }>(
        `/api/v1/admin/courses${q ? `?q=${encodeURIComponent(q)}` : ''}`,
        { signal },
      ),
  });
}

export function useAdminCreditOrders() {
  return useQuery({
    queryKey: ['admin', 'credit-orders'],
    queryFn: ({ signal }) => apiFetch<{ orders: AdminCreditOrder[] }>('/api/v1/admin/credit-orders', { signal }),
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
