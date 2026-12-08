'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/auth-context';
import { Skeleton } from '@/components/ui';

/** Chặn trang yêu cầu đăng nhập: guest → /login?next=..., loading → placeholder. */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === 'guest') {
      const next = pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
    }
  }, [status, pathname, router]);

  if (status === 'loading') return <AppShellSkeleton />;
  if (status === 'guest') return null;
  return <>{children}</>;
}

/**
 * Khung chờ mang hình dạng `AppShell` (sidebar trái từ `md`, thanh tài khoản trên điện thoại)
 * để lúc vào app không giật bố cục (UI-GUIDE §4c). Không import `AppShell` thật: nó cần
 * `user`, thứ chưa có lúc `status === 'loading'`.
 */
function AppShellSkeleton() {
  return (
    <div className="min-h-dvh bg-app" aria-busy="true" aria-live="polite">
      <span className="sr-only">Đang tải…</span>
      <div className="fixed inset-y-0 left-0 hidden w-[72px] flex-col items-center gap-4 border-r border-line pt-5 md:flex xl:w-60">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="size-8" />
        ))}
      </div>
      <div className="flex h-14 items-center justify-end px-5 md:hidden">
        <Skeleton className="size-8 rounded-full" />
      </div>
      <div className="md:pl-[72px] xl:pl-60">
        <div className="mx-auto w-full max-w-6xl px-5 pt-2 sm:px-8 md:pt-8">
          <Skeleton className="h-10 w-72" />
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-44 rounded-card" />
            <Skeleton className="h-44 rounded-card" />
          </div>
        </div>
      </div>
    </div>
  );
}
