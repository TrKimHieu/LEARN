import { authHeaders } from './api-client';
import { config } from './config';

/**
 * Đọc Server-Sent Events. Dùng XMLHttpRequest vì `fetch` của React Native không trả dữ liệu từng phần.
 * `onOpen` gọi khi máy chủ nhận kết nối, `onClose` khi stream đóng hoặc hỏng (không gọi nếu tự huỷ).
 */
export function openEventStream(
  path: string,
  on: { open: () => void; data: (payload: string) => void; close: () => void },
): () => void {
  const xhr = new XMLHttpRequest();
  let read = 0;
  let cancelled = false;
  const drain = () => {
    if (cancelled || xhr.status !== 200) return;
    // Chỉ xử lý sự kiện đã nhận đủ; phần dở chờ lượt sau.
    for (let end; (end = xhr.responseText.indexOf('\n\n', read)) >= 0; read = end + 2) {
      const line = xhr.responseText.slice(read, end);
      if (line.startsWith('data: ')) on.data(line.slice(6));
    }
  };
  xhr.onreadystatechange = () => {
    if (cancelled) return;
    if (xhr.readyState === 2 && xhr.status === 200) on.open();
    if (xhr.readyState >= 3) drain();
    if (xhr.readyState === 4) on.close();
  };
  xhr.onprogress = drain;
  xhr.open('GET', `${config.apiUrl}${path}`);
  for (const [k, v] of Object.entries({ ...authHeaders(), Accept: 'text/event-stream' }))
    xhr.setRequestHeader(k, v);
  xhr.send();
  return () => {
    cancelled = true;
    xhr.abort();
  };
}
