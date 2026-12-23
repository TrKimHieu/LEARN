import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminReportList, BlockedUsers, CreateReportInput, ResolveReportInput } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

const BLOCKS = ['blocks'] as const;
const ADMIN_REPORTS = ['admin', 'reports'] as const;

export function useReport() {
  return useMutation({
    mutationFn: (input: CreateReportInput) => apiFetch('/api/v1/reports', { method: 'POST', body: input }),
  });
}

export function useBlockedUsers() {
  return useQuery({ queryKey: BLOCKS, queryFn: ({ signal }) => apiFetch<BlockedUsers>('/api/v1/blocks', { signal }) });
}

/** Chặn/bỏ chặn đổi danh sách bạn bè và khoá học được chia sẻ. */
function useBlockMutation(method: 'POST' | 'DELETE') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiFetch(`/api/v1/blocks/${userId}`, { method }),
    onSuccess: () =>
      Promise.all(
        [BLOCKS, ['friends'], ['courses'], ['progress']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export const useBlockUser = () => useBlockMutation('POST');
export const useUnblockUser = () => useBlockMutation('DELETE');

export function useAdminReports() {
  return useQuery({ queryKey: ADMIN_REPORTS, queryFn: ({ signal }) => apiFetch<AdminReportList>('/api/v1/admin/reports', { signal }) });
}

export function useResolveReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ResolveReportInput & { id: string }) =>
      apiFetch(`/api/v1/admin/reports/${id}/resolve`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMIN_REPORTS }),
  });
}
