'use client';

import Link from 'next/link';
import { Icon } from '@/components/ui';
import { useNotifications } from './notifications-api';

/** Chuông ở thanh trên: số thông báo chưa đọc, mở trang Thông báo. */
export function NotificationBell() {
  const { data } = useNotifications();
  const unread = data?.unread ?? 0;
  return (
    <Link
      href="/notifications"
      aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      className="relative grid size-11 place-items-center rounded-full text-fg-subtle hover:bg-muted hover:text-fg focus-ring md:size-9"
    >
      <Icon name="bell" size={20} />
      {unread > 0 && (
        <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.625rem] font-bold leading-4 text-white tabular-nums">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
