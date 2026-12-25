/**
 * Ghi link chia sẻ khoá học vào thẻ NFC (bản ghi NDEF URI). Máy khác chạm thẻ: Android mở link
 * `https://…/share/<token>` qua App Link sẵn có (`/share/`), nên không cần màn "đọc thẻ" riêng.
 */
import { shareTokenFromUrl } from './nearby-packet';
import { tr } from '@/i18n';

/** Link được phép ghi: chỉ link chia sẻ https hợp lệ, để thẻ không chứa link lạ. */
export function nfcShareUri(url: string): string | null {
  return /^https:\/\//.test(url) && shareTokenFromUrl(url) ? url : null;
}

/** Token chia sẻ đầu tiên trong các link đọc từ thẻ; null nếu thẻ không chứa link chia sẻ LEARN. */
export function shareTokenFromUris(uris: string[]): string | null {
  for (const u of uris) {
    const token = nfcShareUri(u) && shareTokenFromUrl(u);
    if (token) return token;
  }
  return null;
}

/**
 * Kiểm thẻ trước khi ghi (NTAG213 144 byte, NTAG215 496 byte, NTAG216 872 byte NDEF).
 * Trả lỗi dạng chữ mà `nfcErrorText` nhận ra, hoặc null nếu ghi được.
 */
export function nfcTagProblem(
  tag: { isWritable?: boolean; maxSize?: number } | null,
  size: number,
): string | null {
  if (tag?.isWritable === false) return 'read only';
  if (tag?.maxSize !== undefined && size > tag.maxSize) return 'capacity';
  return null;
}

/** Lời nhắn cho người dùng từ lỗi của thư viện NFC. */
export function nfcErrorText(e: unknown, reading = false): string {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  if (/cancel/i.test(msg)) return reading ? tr('Đã huỷ đọc thẻ.') : tr('Đã huỷ ghi thẻ.');
  if (/not.*support|unsupported/i.test(msg)) return tr('Máy này không có NFC.');
  if (/disabled|not.*enabled/i.test(msg))
    return tr('NFC đang tắt. Hãy bật NFC trong Cài đặt rồi thử lại.');
  if (/read.?only|not.*writable|capacity|too.*(large|big)/i.test(msg))
    return tr('Thẻ này không ghi được (chỉ đọc hoặc quá nhỏ).');
  return reading
    ? tr('Đọc thẻ thất bại. Giữ thẻ sát mặt sau máy rồi thử lại.')
    : tr('Ghi thẻ thất bại. Giữ thẻ sát mặt sau máy rồi thử lại.');
}
