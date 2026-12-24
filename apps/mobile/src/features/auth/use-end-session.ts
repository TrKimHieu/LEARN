import { mayLogout } from '@/features/offline/logout-guard';
import { useOffline } from '@/features/offline/offline-provider';
import { confirmAction } from '@/lib/dialog';

/** Đăng xuất xoá cache và hàng chờ của tài khoản trên máy: gửi trước, còn sót thì hỏi. */
export function useEndSession() {
  const offline = useOffline();
  return async (end: (wipe: () => Promise<void>) => Promise<void>) => {
    const ok = await mayLogout({
      flush: offline.flush,
      countPending: offline.countPending,
      confirm: (n) =>
        confirmAction({
          title: `Còn ${n} thao tác chưa gửi`,
          message: 'Đăng xuất bây giờ sẽ bỏ các thao tác này.',
          confirmLabel: 'Bỏ và đăng xuất',
        }),
    });
    if (!ok) return;
    await end(offline.discard);
  };
}
