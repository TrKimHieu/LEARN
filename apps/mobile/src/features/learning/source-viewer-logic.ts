/** Cách mở một đoạn nguồn: PDF trên máy (nhảy trang + tô sáng), ảnh trên máy, hoặc chỉ đoạn trích. */
export type ViewerMode = 'pdf' | 'image' | 'excerpt';

/** WebView không chạy trên bản web; tệp chỉ có trên máy đã nhập. */
export function viewerMode(
  file: { mime: string; present: boolean } | null,
  platform: string,
): ViewerMode {
  if (!file?.present || platform === 'web') return 'excerpt';
  if (file.mime === 'application/pdf') return 'pdf';
  if (file.mime.startsWith('image/')) return 'image';
  return 'excerpt';
}

/** Đoạn trích bỏ dấu `#` của bộ trích xuất và dấu `…` khi bị cắt — để tìm lại trong text layer PDF. */
export function searchableQuote(excerpt: string): string {
  return excerpt
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/…$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
