import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { CourseDetail, CourseSummary, CreateCourseInput, DocumentList, PatchCourseInput } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

/** Query key trùng với web (`apps/web/src/features/courses/courses-api.ts`) để dễ đối chiếu. */
export function useCourses() {
  return useQuery({
    queryKey: ['courses'],
    queryFn: ({ signal }) => apiFetch<{ courses: CourseSummary[] }>('/api/v1/workspace', { signal }),
  });
}

/** Khoá vừa bị gỡ hoặc xoá mà danh sách trên máy còn giữ: tải lại danh sách để khoá đó biến mất. */
export function useDropMissingCourse(missing: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (missing) void queryClient.invalidateQueries({ queryKey: ['courses'], exact: true });
  }, [missing, queryClient]);
}

export function useCourse(courseId: string) {
  return useQuery({
    queryKey: ['courses', courseId],
    queryFn: ({ signal }) => apiFetch<CourseDetail>(`/api/v1/courses/${courseId}`, { signal }),
    enabled: Boolean(courseId),
  });
}

// Không gồm PENDING: tài liệu xin URL rồi bỏ dở nằm PENDING mãi — hỏi lại sẽ không bao giờ dừng.
const PROCESSING = new Set(['UPLOADED', 'EXTRACTING']);

/**
 * Tài liệu của khoá. Khác web: tự hỏi lại mỗi 3 giây khi còn tài liệu đang trích xuất, để trạng
 * thái "Đang trích xuất → Đã trích xuất" tự đổi — trên điện thoại không có thói quen tải lại trang.
 */
export function useCourseDocuments(courseId: string, enabled = true) {
  return useQuery({
    queryKey: ['courses', courseId, 'documents'],
    queryFn: ({ signal }) => apiFetch<{ documents: DocumentList[] }>(`/api/v1/courses/${courseId}/documents`, { signal }),
    enabled: Boolean(courseId) && enabled,
    refetchInterval: (query) =>
      query.state.data?.documents.some((d) => PROCESSING.has(d.status)) ? 3000 : false,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCourseInput) =>
      apiFetch<CourseDetail>('/api/v1/courses', { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}

export const renameCourse = (courseId: string, title: string) =>
  apiFetch<CourseDetail>(`/api/v1/courses/${encodeURIComponent(courseId)}`, { method: 'PATCH', body: { title } });

/** Đổi ảnh, tên viết tắt của khoá. */
export function useUpdateCourse(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PatchCourseInput) =>
      apiFetch<CourseDetail>(`/api/v1/courses/${encodeURIComponent(courseId)}`, { method: 'PATCH', body: input }),
    onSuccess: (course) => {
      queryClient.setQueryData(['courses', courseId], course);
      void queryClient.invalidateQueries({ queryKey: ['courses'], exact: true });
    },
  });
}

/** W4: xoá khoá học (cùng endpoint với web). Bỏ khỏi cache trước để không hỏi lại khoá đã xoá. */
export function useDeleteCourse(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/courses/${encodeURIComponent(courseId)}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['courses', courseId] });
      void queryClient.invalidateQueries({ queryKey: ['courses'] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}
