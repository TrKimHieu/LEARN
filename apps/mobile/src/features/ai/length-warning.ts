import { tr } from '@/i18n';
// Mỗi đoạn khoảng 1.200 token (`DEFAULT_CHUNKER_OPTIONS` của packages/ai).
const SHORT_CHUNKS = 1;
const LONG_CHUNKS = 100;

/** Hỏi lại trước khi tiêu credit cho tài liệu quá ngắn hoặc quá dài; null = bình thường. */
export function lengthWarning(chunks: number): { title: string; message: string } | null {
  if (chunks <= 0) return null;
  if (chunks <= SHORT_CHUNKS)
    return {
      title: tr('Tài liệu khá ngắn'),
      message: tr(
        'AI có thể chỉ tạo được một bài mà vẫn tốn đủ credit. Thêm tài liệu để có nhiều bài hơn.',
      ),
    };
  if (chunks > LONG_CHUNKS)
    return {
      title: tr('Tài liệu rất dài'),
      message: tr(
        'Khoá sẽ có nhiều chương và mỗi chương sau tốn thêm credit. Chia thành nhiều khoá nhỏ sẽ dễ học hơn.',
      ),
    };
  return null;
}

/** Tổng số đoạn của các tài liệu đã trích xong. */
export const totalChunks = (docs?: readonly { status: string; chunkCount: number | null }[]) =>
  (docs ?? []).reduce((n, d) => n + (d.status === 'EXTRACTED' ? (d.chunkCount ?? 0) : 0), 0);
