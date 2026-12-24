import { randomUUID } from 'expo-crypto';
import { ApiClientError } from '@/lib/api-client';
import type { OutboxItem, OutboxStore } from '@/lib/db/stores';
import { isUnreachableStatus } from '@/lib/server-connection';

export type OutboxRequest = {
  method: OutboxItem['method'];
  path: string;
  body?: unknown;
  /** Key đã dùng cho lần gửi trực tiếp — giữ nguyên khi xếp hàng để server nhận ra lần gửi lại. */
  eventId?: string;
  /** Thao tác nối tiếp nhau (tạo rồi sửa thẻ): còn mục chờ gửi thì xếp sau, không gửi vượt. */
  ordered?: boolean;
};

/**
 * Chỉ request server xử lý idempotent mới được xếp hàng: bắt đầu bài (idempotent sẵn) và nộp bài
 * (server nhận `Idempotency-Key` = `eventId`, LEARN_backend#7), chấm thẻ ôn tập (R5, cùng cơ chế key),
 * chấm thẻ tự tạo (W1; spec flashcards: idempotency key phát lại phản hồi đã lưu), luyện lỗi sai (cùng cơ
 * chế key), tạo bộ thẻ và thẻ, ghi lượt đọc bài (`id` do máy đặt), sửa và xoá (lặp lại không đổi kết quả).
 */
const QUEUEABLE: readonly [methods: string, path: RegExp][] = [
  ['POST', /^\/api\/v1\/courses\/[^/]+\/lessons\/[^/]+\/start$/],
  ['POST', /^\/api\/v1\/lessons\/[^/]+\/exercise\/submit$/],
  ['POST', /^\/api\/v1\/reviews\/(mistakes\/)?[^/]+$/],
  ['POST', /^\/api\/v1\/cards\/[^/]+\/review$/],
  ['POST', /^\/api\/v1\/decks(\/[^/]+\/cards)?$/],
  ['POST', /^\/api\/v1\/progress\/readings$/],
  ['PATCH DELETE', /^\/api\/v1\/(decks|cards)\/[^/]+$/],
];

export function isQueueable(method: string, path: string): boolean {
  return QUEUEABLE.some(([methods, re]) => methods.split(' ').includes(method) && re.test(path));
}

/** Không tới được server: lỗi ném thẳng từ fetch, hoặc `ApiClientError` mất mạng / máy chủ sập. */
export function isNetworkError(err: unknown): boolean {
  return !(err instanceof ApiClientError) || isUnreachableStatus(err.status);
}

export async function enqueue(
  store: OutboxStore,
  req: OutboxRequest,
  now: number = Date.now(),
  uuid: () => string = randomUUID,
): Promise<OutboxItem> {
  if (!isQueueable(req.method, req.path)) {
    throw new Error(`Request không được xếp hàng: ${req.method} ${req.path}`);
  }
  const item: OutboxItem = {
    eventId: req.eventId ?? uuid(),
    method: req.method,
    path: req.path,
    body: req.body === undefined ? null : JSON.stringify(req.body),
    createdAt: now,
    attempts: 0,
    lastError: null,
  };
  await store.add(item);
  return item;
}

export type FlushResult = { sent: number; dropped: number; remaining: number };

const inFlight = new WeakMap<OutboxStore, Promise<FlushResult>>();

async function runFlush(
  store: OutboxStore,
  send: (item: OutboxItem) => Promise<void>,
): Promise<FlushResult> {
  let sent = 0;
  let dropped = 0;
  // Đọc lại đầu hàng sau mỗi mục: thao tác thêm vào lúc đang gửi cũng đi trong lượt này.
  for (let item = (await store.list())[0]; item; item = (await store.list())[0]) {
    try {
      await send(item);
      await store.remove(item.eventId);
      sent += 1;
    } catch (err) {
      // 401/408/429 là tạm thời: giữ mục để gửi lại, không mất bài người học đã làm.
      if (
        err instanceof ApiClientError &&
        err.status >= 400 &&
        err.status < 500 &&
        ![401, 408, 429].includes(err.status)
      ) {
        await store.remove(item.eventId);
        dropped += 1;
        continue;
      }
      await store.markFailed(item.eventId, err instanceof Error ? err.message : String(err));
      break;
    }
  }
  return { sent, dropped, remaining: await store.count() };
}

/** Gửi lần lượt theo `createdAt`. Lần gọi thứ hai khi đang chạy trả lại promise đang chạy. */
export function flushOutbox(
  store: OutboxStore,
  send: (item: OutboxItem) => Promise<void>,
): Promise<FlushResult> {
  const running = inFlight.get(store);
  if (running) return running;
  const p = runFlush(store, send).finally(() => inFlight.delete(store));
  inFlight.set(store, p);
  return p;
}

type Sink = (req: OutboxRequest) => Promise<void>;
let sink: Sink | null = null;
let hasPending: () => Promise<boolean> = async () => false;

export function setOutboxSink(
  next: Sink | null,
  pending: () => Promise<boolean> = async () => false,
): void {
  sink = next;
  hasPending = pending;
}

/**
 * Mutation dùng `queueOrSend` phải có tuỳ chọn này: mặc định React Query tạm dừng mutation khi máy
 * báo offline, thao tác chỉ nằm trong RAM và mất nếu app bị tắt trước khi có mạng.
 */
export const QUEUED_MUTATION = { networkMode: 'always' } as const;

/** Gửi ngay; lỗi mạng + request queueable + có sink thì xếp hàng và resolve `undefined`. */
export async function queueOrSend<T>(
  req: OutboxRequest,
  sendNow: () => Promise<T>,
): Promise<T | undefined> {
  if (req.ordered && sink && (await hasPending())) {
    await sink(req);
    return undefined;
  }
  try {
    return await sendNow();
  } catch (err) {
    if (isNetworkError(err) && isQueueable(req.method, req.path) && sink) {
      await sink(req);
      return undefined;
    }
    throw err;
  }
}
