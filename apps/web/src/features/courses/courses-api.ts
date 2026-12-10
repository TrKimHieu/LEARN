import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CourseDetail,
  CourseSummary,
  CreateCourseInput,
  DocumentList,
} from '@learn/contracts';
import { apiFetch } from '@/lib/api-client';
import { refreshCourseData, refreshUsage } from '@/lib/query-refresh';
import { documentsRefetchInterval } from './document-polling';
import { track } from '@/lib/analytics';

export function useCourses() {
  return useQuery({
    queryKey: ['courses'],
    queryFn: () => apiFetch<{ courses: CourseSummary[] }>('/api/v1/workspace'),
  });
}

export function useCourse(courseId: string) {
  return useQuery({
    queryKey: ['courses', courseId],
    queryFn: () => apiFetch<CourseDetail>(`/api/v1/courses/${courseId}`),
    enabled: Boolean(courseId),
  });
}

export function useCourseDocuments(courseId: string, enabled = true) {
  return useQuery({
    queryKey: ['courses', courseId, 'documents'],
    queryFn: () => apiFetch<{ documents: DocumentList[] }>(`/api/v1/courses/${courseId}/documents`),
    enabled: Boolean(courseId) && enabled,
    // Upload xong tài liệu mới chỉ UPLOADED; worker trích xuất bất đồng bộ. Không hỏi lại thì
    // nút "Sinh bài học" (cần EXTRACTED) xám tới khi F5.
    refetchInterval: (query) => documentsRefetchInterval(query.state.data),
  });
}

export function useDeleteCourse(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/courses/${courseId}`, { method: 'DELETE' }),
    onSuccess: () => {
      // Bỏ khỏi cache trước khi làm mới, để không hỏi lại một khóa học đã xóa.
      queryClient.removeQueries({ queryKey: ['courses', courseId] });
      return refreshCourseData(queryClient);
    },
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCourseInput) =>
      apiFetch<CourseDetail>('/api/v1/courses', { method: 'POST', body: input }),
    onSuccess: () => {
      track('course_created');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      void refreshUsage(queryClient);
    },
  });
}
