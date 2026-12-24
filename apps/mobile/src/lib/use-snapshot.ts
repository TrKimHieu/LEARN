import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';

/**
 * Chụp dữ liệu một lần lúc mở phiên ôn, giữ nguyên tới khi rời màn. Có bản lưu cũ thì chờ bản mới,
 * để không ôn lại thẻ đã chấm hay bỏ sót thẻ vừa đến hạn; mất mạng hoặc lỗi thì dùng bản lưu.
 */
export function useSnapshot<T>(query: UseQueryResult<T>): T | undefined {
  const [taken, setTaken] = useState<{ data: T } | null>(null);
  const settled = query.fetchStatus !== 'fetching' || query.failureCount > 0;
  if (!taken && settled && query.data !== undefined) setTaken({ data: query.data });
  return taken?.data;
}
