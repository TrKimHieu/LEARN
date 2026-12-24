import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Article, DocumentList, ImportTextDocumentInput } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

/** Gửi văn bản đã trích tại máy; không có tệp gốc nào đi theo. */
export function useImportText() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, input }: { courseId: string; input: ImportTextDocumentInput }) =>
      apiFetch<DocumentList>(`/api/v1/courses/${courseId}/documents/text`, {
        method: 'POST',
        body: input,
        timeoutMs: 60_000,
      }),
    onSuccess: () =>
      // Cả danh sách khoá (số tài liệu), chi tiết khoá và danh sách tài liệu.
      qc.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export const readArticle = (url: string) =>
  apiFetch<Article>('/api/v1/documents/article', {
    method: 'POST',
    body: { url },
    timeoutMs: 30_000,
  });
