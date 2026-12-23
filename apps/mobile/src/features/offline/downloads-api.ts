import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { downloadCourse, listDownloads, removeDownload } from '@/lib/offline/course-download';
import { useOffline } from './offline-provider';

const DOWNLOADS = ['downloads'] as const;
/** Nằm trong cache chứ không trong state của màn: rời màn giữa chừng, quay lại vẫn thấy tiến độ. */
const progressKey = (courseId: string) => ['downloads', 'progress', courseId] as const;

/** Khoá đã tải về máy, đọc thẳng từ SQLite. */
export function useDownloads() {
  const { kv } = useOffline();
  return useQuery({
    queryKey: DOWNLOADS,
    queryFn: kv ? () => listDownloads(kv) : skipToken,
    networkMode: 'always',
  });
}

/** `ratio` 0..1 khi đang tải, ngược lại null. */
export function useCourseDownload(courseId: string) {
  const qc = useQueryClient();
  const { kv } = useOffline();
  const downloads = useDownloads();
  const progress = useQuery<number | null>({ queryKey: progressKey(courseId), queryFn: skipToken });
  const start = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!kv) return;
      const report = (ratio: number | null) => qc.setQueryData(progressKey(courseId), ratio);
      report(0);
      try {
        await downloadCourse(qc, kv, courseId, { onProgress: report });
        await qc.invalidateQueries({ queryKey: DOWNLOADS, exact: true });
      } finally {
        report(null);
      }
    },
  });
  return {
    available: kv !== null,
    downloaded: downloads.data?.some((d) => d.courseId === courseId) ?? false,
    ratio: progress.data ?? null,
    error: start.error,
    start: () => start.mutate(),
  };
}

export function useRemoveDownload() {
  const qc = useQueryClient();
  const { kv } = useOffline();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (courseId: string) => {
      if (kv) await removeDownload(qc, kv, courseId);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: DOWNLOADS, exact: true }),
  });
}
