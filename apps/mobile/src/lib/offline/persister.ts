import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { CONTRACTS_HASH } from '@/contracts';
import type { KvStore } from '@/lib/db/stores';
import { APP_VERSION } from '@/lib/server-meta';

export const PERSIST_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export function persistBuster(): string {
  return `${CONTRACTS_HASH}:${APP_VERSION}`;
}

/** Cache đổi vài chục lần khi đổi tab; gom lại, tối đa một lần ghi mỗi giây. */
const WRITE_EVERY_MS = 1000;

export function createKvPersister(
  kv: KvStore,
  key = 'rq-cache',
): Persister & {
  /** Ghi ngay phần đang chờ: trước khi app xuống nền hoặc đóng DB. */ flush: () => Promise<void>;
} {
  let latest: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const take = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const client = latest;
    latest = null;
    return client;
  };
  const flush = async () => {
    const client = take();
    if (client) await kv.set(key, JSON.stringify(client));
  };
  return {
    flush,
    persistClient: async (client: PersistedClient) => {
      latest = client;
      // Ghi hỏng thì lần đổi cache sau ghi lại bản đầy đủ.
      timer ??= setTimeout(() => void flush().catch(() => undefined), WRITE_EVERY_MS);
    },
    restoreClient: async () => {
      const raw = await kv.get(key);
      if (raw === null) return undefined;
      try {
        return JSON.parse(raw) as PersistedClient;
      } catch {
        return undefined;
      }
    },
    removeClient: async () => {
      take();
      await kv.remove(key);
    },
  };
}

export function shouldPersistQuery(q: {
  queryKey: readonly unknown[];
  state: { status: string };
}): boolean {
  if (q.state.status !== 'success') return false;
  const head = q.queryKey[0];
  // `source-files`, `study-log`, `downloads` đọc thẳng từ SQLite/file system; lưu lại chỉ sinh bản cũ.
  return (
    head !== 'meta' &&
    head !== 'admin' &&
    head !== 'source-files' &&
    head !== 'study-log' &&
    head !== 'downloads'
  );
}
