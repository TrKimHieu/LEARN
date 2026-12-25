import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { apiFetch, readRefreshToken } from '@/lib/api-client';
import { config } from '@/lib/config';
import { dbNameFor } from '@/lib/db/scope';
import { openAccountDb } from '@/lib/db/sqlite';
import type { OutboxItem } from '@/lib/db/stores';
import { readLastUser } from '@/lib/last-user';
import { flushOutbox } from './outbox';

/**
 * Đồng bộ nền: hệ điều hành đánh thức app để gửi hàng chờ, kể cả khi người dùng không mở app lại.
 * Giờ chạy do Android/iOS quyết định (tối thiểu 15 phút, có mạng, đủ pin), không hứa đúng phút.
 *
 * Tệp này phải được nạp từ `index.js`: lúc chạy nền không có màn nào được dựng, nên `defineTask`
 * đặt trong màn hay layout sẽ không tồn tại.
 */
export const SYNC_TASK = 'learn-outbox-sync';
const INTERVAL_MINUTES = 15;

/** Gửi lại cùng key: server trả kết quả lần đầu thay vì ghi thêm (LEARN_backend#7). */
export const sendItem = (item: OutboxItem): Promise<void> =>
  apiFetch(item.path, {
    method: item.method,
    body: item.body ? JSON.parse(item.body) : undefined,
    headers: { 'Idempotency-Key': item.eventId },
  }).then(() => undefined);

let liveFlush: (() => Promise<void>) | null = null;
let headless: Promise<void> | null = null;

/** App đang sống thì task dùng luôn DB đang mở, không mở kết nối thứ hai tới cùng một tệp. */
export function setLiveFlush(flush: (() => Promise<void>) | null): void {
  liveFlush = flush;
}

/** Chờ lượt nền đang gửi dở xong rồi mới mở DB, kẻo một thao tác bị gửi hai lần. */
export const headlessDone = (): Promise<void> => headless ?? Promise.resolve();

async function flushClosedApp(): Promise<void> {
  const user = await readLastUser();
  if (!user || !(await readRefreshToken())) return;
  const db = await openAccountDb(
    dbNameFor({ environment: config.environment, origin: config.apiUrl, userId: user.id }),
  );
  try {
    await flushOutbox(db.outbox, sendItem);
  } finally {
    await db.close();
  }
}

export async function runBackgroundSync(): Promise<void> {
  if (liveFlush) return liveFlush();
  headless ??= flushClosedApp().finally(() => {
    headless = null;
  });
  return headless;
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(SYNC_TASK, async () => {
    try {
      await runBackgroundSync();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Máy không cho chạy nền (iOS Simulator, người dùng tắt): hàng chờ vẫn gửi khi mở app như trước. */
export async function startBackgroundSync(): Promise<void> {
  if (Platform.OS === 'web') return;
  await BackgroundTask.registerTaskAsync(SYNC_TASK, { minimumInterval: INTERVAL_MINUTES }).catch(
    () => undefined,
  );
}

export async function stopBackgroundSync(): Promise<void> {
  if (Platform.OS === 'web') return;
  await BackgroundTask.unregisterTaskAsync(SYNC_TASK).catch(() => undefined);
}
