import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CourseMembersResponse, JoinShareResponse, ShareLinkResponse } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

/** Danh sách khoá học, tiến độ đổi theo — giống `useDeleteCourse`. */
const refreshCourseData = (client: QueryClient) =>
  Promise.all([
    client.invalidateQueries({ queryKey: ['courses'] }),
    client.invalidateQueries({ queryKey: ['progress'] }),
  ]);

const membersKey = (courseId: string) => ['courses', courseId, 'members'] as const;
const linkKey = (courseId: string) => ['courses', courseId, 'share-link'] as const;

export function useCourseMembers(courseId: string, enabled: boolean) {
  return useQuery({
    queryKey: membersKey(courseId),
    queryFn: ({ signal }) => apiFetch<CourseMembersResponse>(`/api/v1/courses/${courseId}/members`, { signal }),
    enabled,
  });
}

export function useShareLink(courseId: string, enabled: boolean) {
  return useQuery({
    queryKey: linkKey(courseId),
    queryFn: ({ signal }) => apiFetch<ShareLinkResponse>(`/api/v1/courses/${courseId}/share-link`, { signal }),
    enabled,
  });
}

/** Mọi thao tác quản lý chia sẻ của chủ: làm mới danh sách người học và link sau khi xong. */
function useOwnerMutation<T>(courseId: string, run: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: membersKey(courseId) });
      void queryClient.invalidateQueries({ queryKey: linkKey(courseId) });
    },
  });
}

export const useAddMembers = (courseId: string) =>
  useOwnerMutation(courseId, (userIds: string[]) =>
    apiFetch(`/api/v1/courses/${courseId}/members`, { method: 'POST', body: { userIds } }),
  );

export const useRemoveMember = (courseId: string) =>
  useOwnerMutation(courseId, (userId: string) =>
    apiFetch(`/api/v1/courses/${courseId}/members/${userId}`, { method: 'DELETE' }),
  );

export const useCreateShareLink = (courseId: string) =>
  useOwnerMutation(courseId, () =>
    apiFetch<ShareLinkResponse>(`/api/v1/courses/${courseId}/share-link`, { method: 'POST' }),
  );

export const useRevokeShareLink = (courseId: string) =>
  useOwnerMutation(courseId, () =>
    apiFetch(`/api/v1/courses/${courseId}/share-link`, { method: 'DELETE' }),
  );

/** Đóng băng / hiện lại / tự gỡ: đổi danh sách khoá học nên làm mới dữ liệu khoá học. */
function useCourseListMutation(path: string, method: 'POST' | 'DELETE') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch(path, { method }),
    onSuccess: () => refreshCourseData(queryClient),
  });
}

export const useHideCourse = (courseId: string) =>
  useCourseListMutation(`/api/v1/courses/${courseId}/hide`, 'POST');
export const useUnhideCourse = (courseId: string) =>
  useCourseListMutation(`/api/v1/courses/${courseId}/unhide`, 'POST');
export const useLeaveCourse = (courseId: string) =>
  useCourseListMutation(`/api/v1/courses/${courseId}/membership`, 'DELETE');

export function useJoinShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      apiFetch<JoinShareResponse>(`/api/v1/share/${token}/join`, { method: 'POST' }),
    onSuccess: () => refreshCourseData(queryClient),
  });
}
