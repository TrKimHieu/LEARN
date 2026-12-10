'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';

/**
 * Error boundary cấp route — lỗi RENDER chưa được bắt ở đâu khác. `detail` mang
 * `error.digest` (mã Next gắn cho log phía server) để người dùng copy khi báo lỗi.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Chunk JS hỏng (tab cũ sau deploy, mạng chập chờn): tải lại trang một lần thay vì kẹt ở màn lỗi.
  useEffect(() => {
    if (!/ChunkLoadError|Loading chunk/.test(`${error.name} ${error.message}`)) return;
    const key = `chunk-reload:${location.pathname}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    location.reload();
  }, [error]);

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-app px-4">
      <h1 className="sr-only">Lỗi</h1>
      <div className="w-full max-w-md">
        <ErrorState
          title="Đã có lỗi xảy ra"
          description="Trang không hiển thị được. Vui lòng thử lại."
          detail={error.digest}
          onRetry={reset}
        />
      </div>
    </main>
  );
}
