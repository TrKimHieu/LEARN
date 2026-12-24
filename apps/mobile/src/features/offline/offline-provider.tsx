import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/features/auth/auth-context';
import { apiFetch } from '@/lib/api-client';
import { config } from '@/lib/config';
import { dbNameFor } from '@/lib/db/scope';
import { deleteAccountDb, openAccountDb } from '@/lib/db/sqlite';
import type { KvStore, OutboxStore, SourceFileStore } from '@/lib/db/stores';
import { deleteSourceDir } from '@/lib/source-files';
import { warmDecks } from '@/features/flashcards/deck-cache';
import { refreshDownloads, restoreDownloads } from '@/lib/offline/course-download';
import { enqueue, flushOutbox, setOutboxSink } from '@/lib/offline/outbox';
import { useServerDisconnected } from '@/lib/server-connection';
import {
  createKvPersister,
  PERSIST_MAX_AGE,
  persistBuster,
  shouldPersistQuery,
} from '@/lib/offline/persister';

type OfflineValue = {
  /** Số thao tác đang chờ gửi lên máy chủ. */
  pendingCount: number;
  countPending: () => Promise<number>;
  flush: () => Promise<void>;
  /** Đăng xuất hẳn: ngừng lưu cache, xoá DB của tài khoản này khỏi máy. */
  discard: () => Promise<void>;
  /** Chỉ mục bản sao tệp gốc của tài khoản đang mở; null khi chưa mở DB. */
  sources: { store: SourceFileStore; dbName: string } | null;
  /** kv của DB tài khoản (thời gian học cục bộ...); null khi chưa mở DB. */
  kv: KvStore | null;
};

const OfflineContext = createContext<OfflineValue>({
  pendingCount: 0,
  countPending: async () => 0,
  flush: async () => {},
  discard: async () => {},
  sources: null,
  kv: null,
});

type Session = {
  name: string;
  outbox: OutboxStore;
  kv: KvStore;
  sourceFiles: SourceFileStore;
  close: () => Promise<void>;
  stopPersist: () => void;
  /** Ghi nốt cache đang chờ xuống máy. */
  flushCache: () => Promise<void>;
};

/**
 * Cache đọc + hàng chờ gửi theo tài khoản (ADR R2). Mở DB khi có user, đóng khi user rời đi.
 * Hết phiên (không phải đăng xuất) chỉ đóng DB — đăng nhập lại cùng tài khoản vẫn còn hàng chờ.
 */
export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const session = useRef<Session | null>(null);
  const warming = useRef(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [sources, setSources] = useState<OfflineValue['sources']>(null);
  const [kv, setKv] = useState<KvStore | null>(null);

  const refreshCount = useCallback(async () => {
    setPendingCount(session.current ? await session.current.outbox.count() : 0);
  }, []);

  const flush = useCallback(async () => {
    const s = session.current;
    if (!s || !onlineManager.isOnline()) return;
    const { sent, remaining } = await flushOutbox(s.outbox, (item) => {
      return apiFetch(item.path, {
        method: item.method,
        body: item.body ? JSON.parse(item.body) : undefined,
        // Gửi lại cùng key: server trả kết quả lần đầu thay vì ghi thêm (LEARN_backend#7).
        headers: { 'Idempotency-Key': item.eventId },
      }).then(() => undefined);
    });
    await refreshCount();
    // Bài nộp / bài bắt đầu từ hàng chờ đã tới server: tiến độ và điểm trên máy đã cũ.
    if (sent > 0) await queryClient.invalidateQueries();
    // Còn thao tác chưa gửi thì bản trên máy mới hơn máy chủ, chưa được tải đè.
    if (remaining > 0 || session.current !== s || warming.current) return;
    warming.current = true;
    try {
      await warmDecks(queryClient, apiFetch);
      await refreshDownloads(queryClient, s.kv);
      await queryClient.invalidateQueries({ queryKey: ['downloads'], exact: true });
    } catch {
      // Tải sẵn hỏng thì lần có mạng sau làm lại.
    } finally {
      warming.current = false;
    }
  }, [refreshCount, queryClient]);

  const closeSession = useCallback(async () => {
    const s = session.current;
    session.current = null;
    setOutboxSink(null);
    setPendingCount(0);
    setSources(null);
    setKv(null);
    if (!s) return null;
    s.stopPersist();
    await s.flushCache().catch(() => undefined);
    await s.close().catch(() => undefined);
    return s.name;
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const name = dbNameFor({ environment: config.environment, origin: config.apiUrl, userId });
    (async () => {
      const db = await openAccountDb(name);
      if (cancelled) {
        await db.close();
        return;
      }
      const current: Session = {
        name,
        outbox: db.outbox,
        kv: db.kv,
        sourceFiles: db.sourceFiles,
        close: db.close,
        stopPersist: () => {},
        flushCache: async () => {},
      };
      session.current = current;
      setSources({ store: db.sourceFiles, dbName: name });
      setKv(db.kv);
      const persister = createKvPersister(db.kv);
      const restore = persister.restoreClient;
      persister.restoreClient = async () => {
        const cached = await restore();
        // Unsubscribing persistence cannot cancel an already-running SQLite read.
        return !cancelled && session.current === current ? cached : undefined;
      };
      const [stopPersist] = persistQueryClient({
        queryClient,
        persister,
        maxAge: PERSIST_MAX_AGE,
        buster: persistBuster(),
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
      });
      current.stopPersist = stopPersist;
      current.flushCache = persister.flush;
      setOutboxSink(
        async (req) => {
          await enqueue(db.outbox, req);
          await refreshCount();
          void flush();
        },
        async () => (await db.outbox.count()) > 0,
      );
      await refreshCount();
      await restoreDownloads(queryClient, db.kv, () => !cancelled && session.current === current);
      await flush();
    })().catch(() => {
      // Không mở được DB: app vẫn chạy online như trước, chỉ thiếu cache offline.
    });
    return () => {
      cancelled = true;
      void closeSession();
    };
  }, [userId, queryClient, refreshCount, flush, closeSession]);

  // Gửi hàng chờ khi có mạng lại và khi app quay về foreground.
  useEffect(() => {
    const offOnline = onlineManager.subscribe((online) => {
      if (online) void flush();
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void flush();
      else void session.current?.flushCache().catch(() => undefined);
    });
    return () => {
      offOnline();
      sub.remove();
    };
  }, [flush]);

  // Máy chủ sống lại trong lúc máy vẫn có mạng: không có sự kiện mạng nào báo, nên gửi hàng chờ và
  // tải lại phần đang lỗi ở đây.
  const down = useServerDisconnected();
  useEffect(() => {
    if (down) return;
    void flush();
    void queryClient.refetchQueries({
      type: 'active',
      predicate: (q) => q.state.status === 'error',
    });
  }, [down, flush, queryClient]);

  const discard = useCallback(async () => {
    const name = await closeSession();
    if (name) {
      await deleteAccountDb(name);
      deleteSourceDir(name);
    }
  }, [closeSession]);

  const countPending = useCallback(
    async () => (session.current ? session.current.outbox.count() : 0),
    [],
  );
  const value = useMemo(
    () => ({ pendingCount, countPending, flush, discard, sources, kv }),
    [pendingCount, countPending, flush, discard, sources, kv],
  );
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineValue {
  return useContext(OfflineContext);
}
