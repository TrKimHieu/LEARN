/**
 * Link vào app (F4-1): `learn://…`, link https của web (cùng origin với API, ADR 017) và `exp://…/--/…`
 * của Expo Go. Đường dẫn web khác đường dẫn app (`/courses/x/lessons/y` ↔ `/course/x/lesson/y`).
 */
import { z } from 'zod';

// Mã trong link là dữ liệu ngoài, đi thẳng vào URL API: chặn `..`, `%2F`…
const segments = z.array(z.string().regex(/^[\w-]+$/));

/** Màn khoá học / bộ thẻ mà link trỏ tới; null để Expo Router tự xử lý như trước. */
export function contentPath(incoming: string): string | null {
  const [path = ''] = incoming
    .replace(/^(https?:\/\/[^/?#]*|exps?:\/\/[^?#]*?\/--|learn:\/\/)/i, '')
    .split(/[?#]/);
  const [root, ...rest] = path.split('/').filter(Boolean);
  const [id, sub] = rest;
  if (!id || !segments.safeParse(rest).success) return null;
  // Link chia sẻ khoá học: mã phải đúng dạng máy chủ phát (`shareTokenParamSchema`).
  if (root === 'share')
    return rest.length === 1 && /^[A-Za-z0-9_-]{22,64}$/.test(id) ? `/share/${id}` : null;
  if (root === 'course' || root === 'courses') {
    if (sub === 'lessons') rest[1] = 'lesson';
    return `/course/${rest.join('/')}`;
  }
  if (root === 'deck' || root === 'decks') {
    if (id === 'drafts' || id === 'generate') return `/flashcards-${id}`;
    return sub === 'review' ? `/deck-review?deck=${id}` : `/deck/${id}`;
  }
  return null;
}

/** Link để chia sẻ: trang web tương ứng, máy đã cài app thì mở thẳng màn đó. */
export function webLink(origin: string, kind: 'courses' | 'decks', id: string): string {
  return `${origin}/${kind}/${id}`;
}

// Chưa đăng nhập thì `Stack.Protected` bỏ màn đích: giữ link để mở sau khi vào được app.
let held: string | null = null;
let inApp = false;

export function holdLink(path: string): void {
  if (!inApp) held = path;
}

/** Báo trạng thái đăng nhập; khi vào được app thì trả link đang giữ, đúng một lần. */
export function releaseLink(authed: boolean): string | null {
  inApp = authed;
  if (!authed) return null;
  const path = held;
  held = null;
  return path;
}

/**
 * Đường dẫn trong dữ liệu push (`data.url`) là dữ liệu ngoài. Chỉ nhận đường dẫn trong app: bắt đầu
 * bằng một dấu `/`, không phải `//host` (URL cùng giao thức), không có `\\`, không có scheme (`:`).
 */
export function safePushPath(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  if (url.includes('\\') || url.includes(':') || /[\u0000-\u001f]/.test(url)) return null;
  return url;
}
