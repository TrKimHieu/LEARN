import { tr } from '@/i18n';
/**
 * Định dạng hiển thị — cùng nguyên tắc với `apps/web/src/lib/format.ts`: mốc gần thì nói
 * "3 giờ trước", xa hơn một tuần thì hiện ngày.
 *
 * Tự viết thay vì `Intl.RelativeTimeFormat`: Hermes (engine JS của React Native) không có đủ
 * `Intl`, và app phải hiện đúng như nhau trên mọi máy.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

export function dateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return tr('{0}/{1}/{2}', d.getDate(), d.getMonth() + 1, d.getFullYear());
}

/** "sau 3 ngày" · "vừa xong" · "3 phút trước" · "hôm qua" · "12/9/2026". Chuỗi rỗng nếu ngày không hợp lệ. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const ms = then.getTime();
  if (Number.isNaN(ms)) return '';
  const diff = now.getTime() - ms;

  // Tương lai quá một phút là mốc sắp tới; ít hơn thì chỉ là đồng hồ lệch.
  if (diff <= -MINUTE) {
    if (-diff < HOUR) return tr('sau {0} phút', Math.round(-diff / MINUTE));
    if (-diff < DAY) return tr('sau {0} giờ', Math.round(-diff / HOUR));
    if (-diff < 7 * DAY) return tr('sau {0} ngày', Math.round(-diff / DAY));
    return dateLabel(iso);
  }
  if (diff < MINUTE) return tr('vừa xong');
  if (diff < HOUR) return tr('{0} phút trước', Math.floor(diff / MINUTE));
  if (diff < DAY) return tr('{0} giờ trước', Math.floor(diff / HOUR));
  const days = Math.floor(diff / DAY);
  if (days === 1) return tr('hôm qua');
  if (days < 7) return tr('{0} ngày trước', days);
  return dateLabel(iso);
}

/** Mốc đầy đủ tới phút — cho chỗ cần chính xác. */
export function absoluteTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Lưới an toàn cho luật "không đổ enum thô của API ra màn hình" (UI-GUIDE §10 của LEARN):
 * mã backend thêm sau vẫn đọc được thay vì lọt "PAST_DUE" ra giao diện.
 */
export function humanizeCode(code: string): string {
  const words = code.toLowerCase().replace(/_/g, ' ').trim();
  if (words.length === 0) return code;
  return words.charAt(0).toUpperCase() + words.slice(1);
}
