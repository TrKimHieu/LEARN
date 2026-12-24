import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { CONTRACTS_HASH, type CourseAnswerKeys, type CourseDetail, type ExerciseRead, type LessonSummary } from '@/contracts';
import { apiFetch, ApiClientError } from '@/lib/api-client';
import type { KvStore } from '@/lib/db/stores';
import { isUnreachableStatus } from '@/lib/server-connection';

/**
 * Khoá học tải về máy: chụp đúng các query mà màn hình dùng (cùng khoá cache), lưu riêng trong kv của
 * tài khoản. Tách khỏi `rq-cache` vì bản đó tự hết hạn sau 7 ngày.
 */
export type DownloadedCourse = {
  courseId: string;
  title: string;
  bytes: number;
  savedAt: number;
  /** Contracts lúc tải: đổi thì dữ liệu có thể sai dạng, phải tải lại. */
  hash: string;
};
type Snapshot = { hash: string; savedAt: number; queries: [QueryKey, unknown][] };

const INDEX = 'offline-courses';
const snapshotKey = (courseId: string) => `offline-course:${courseId}`;
const STALE_MS = 24 * 60 * 60 * 1000;
const CONCURRENCY = 4;

export const answerKeysKey = (courseId: string) => ['courses', courseId, 'answer-keys'] as const;

async function readJson<T>(kv: KvStore, key: string): Promise<T | null> {
  try {
    return JSON.parse((await kv.get(key)) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export async function listDownloads(kv: KvStore): Promise<DownloadedCourse[]> {
  return (await readJson<DownloadedCourse[]>(kv, INDEX)) ?? [];
}

// Đọc rồi ghi danh sách phải nối đuôi nhau: hai khoá tải xong cùng lúc không được ghi đè nhau.
let indexQueue: Promise<unknown> = Promise.resolve();
function updateIndex(kv: KvStore, change: (list: DownloadedCourse[]) => DownloadedCourse[]): Promise<void> {
  const run = indexQueue.then(async () => kv.set(INDEX, JSON.stringify(change(await listDownloads(kv)))));
  indexQueue = run.catch(() => undefined);
  return run;
}

export async function downloadCourse(
  qc: QueryClient,
  kv: KvStore,
  courseId: string,
  { onProgress, now = Date.now() }: { onProgress?: (ratio: number) => void; now?: number } = {},
): Promise<void> {
  const queries: Snapshot['queries'] = [];
  const get = async <T>(queryKey: QueryKey, path: string): Promise<T> => {
    const data = await qc.fetchQuery({
      queryKey,
      queryFn: () => apiFetch<T>(path),
      staleTime: 0,
      // Mặc định React Query tạm dừng khi offline: nút tải sẽ quay mãi thay vì báo lỗi.
      networkMode: 'always',
    });
    queries.push([queryKey, data]);
    return data;
  };
  const base = `/api/v1/courses/${courseId}`;
  const [course, { lessons }] = await Promise.all([
    get<CourseDetail>(['courses', courseId], base),
    get<{ lessons: LessonSummary[] }>(['courses', courseId, 'lessons'], `${base}/lessons`),
    get(['courses', courseId, 'path'], `${base}/path`),
    get(['courses', courseId, 'concepts'], `${base}/concepts`),
    get<CourseAnswerKeys>(answerKeysKey(courseId), `${base}/answer-keys`),
  ]);

  let done = 0;
  const pending = [...lessons];
  const worker = async () => {
    for (let l = pending.shift(); l; l = pending.shift()) {
      await get(['courses', courseId, 'lessons', l.id], `${base}/lessons/${l.id}`);
      await get(['courses', courseId, 'lessons', l.id, 'sources'], `${base}/lessons/${l.id}/sources`);
      if (l.exerciseCount > 0) {
        const path = `/api/v1/lessons/${l.id}/exercise`;
        const key = (id: string) => ['lessons', l.id, 'exercise', id];
        const first = await get<ExerciseRead>(key('first'), path);
        qc.setQueryData(key(first.id), first);
        queries.push([key(first.id), first]);
        for (const e of first.exercises) {
          if (e.id !== first.id) await get(key(e.id), `${path}?exerciseId=${encodeURIComponent(e.id)}`);
        }
      }
      onProgress?.(++done / lessons.length);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const raw = JSON.stringify({ hash: CONTRACTS_HASH, savedAt: now, queries } satisfies Snapshot);
  await kv.set(snapshotKey(courseId), raw);
  await updateIndex(kv, (list) => [
    ...list.filter((d) => d.courseId !== courseId),
    { courseId, title: course.title, bytes: raw.length, savedAt: now, hash: CONTRACTS_HASH },
  ]);
}

export async function removeDownload(qc: QueryClient, kv: KvStore, courseId: string): Promise<void> {
  await updateIndex(kv, (list) => list.filter((d) => d.courseId !== courseId));
  await kv.remove(snapshotKey(courseId));
  qc.removeQueries({ queryKey: answerKeysKey(courseId) });
}

/** Đổ bản tải vào cache lúc mở app. Dữ liệu trong cache mới hơn thì giữ. */
export async function restoreDownloads(
  qc: QueryClient,
  kv: KvStore,
  isActive: () => boolean = () => true,
): Promise<void> {
  for (const { courseId } of await listDownloads(kv)) {
    const snap = await readJson<Snapshot>(kv, snapshotKey(courseId));
    if (!isActive()) return;
    if (snap?.hash !== CONTRACTS_HASH) continue;
    for (const [key, data] of snap.queries) {
      if ((qc.getQueryState(key)?.dataUpdatedAt ?? 0) < snap.savedAt) {
        qc.setQueryData(key, data, { updatedAt: snap.savedAt });
      }
    }
  }
}

/** Khi có mạng: tải lại bản cũ hơn một ngày; khoá không còn đọc được thì gỡ. */
export async function refreshDownloads(qc: QueryClient, kv: KvStore, now = Date.now()): Promise<void> {
  for (const d of await listDownloads(kv)) {
    if (d.hash === CONTRACTS_HASH && now - d.savedAt < STALE_MS) continue;
    try {
      await downloadCourse(qc, kv, d.courseId);
    } catch (err) {
      if (!(err instanceof ApiClientError) || isUnreachableStatus(err.status)) return;
      if (err.status === 403 || err.status === 404) await removeDownload(qc, kv, d.courseId);
    }
  }
}
