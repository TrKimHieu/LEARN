'use client';

import Link from 'next/link';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, cn } from '@/components/ui';
import { useMarkAllRead, useNotifications } from '@/features/notifications/notifications-api';
import { notificationText } from '@/features/notifications/notification-text';
import { errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { usePageTitle } from '@/lib/use-page-title';

export default function NotificationsPage() {
  usePageTitle('Thông báo');
  const list = useNotifications();
  const markAll = useMarkAllRead();
  const items = list.data?.notifications ?? [];

  return (
    <>
      <PageHeader
        title="Thông báo"
        action={
          (list.data?.unread ?? 0) > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              loading={markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              Đánh dấu đã đọc tất cả
            </Button>
          ) : undefined
        }
      />
      {list.isLoading && <LoadingState rows={3} variant="list" label="Đang tải thông báo" />}
      {list.isError && (
        <ErrorState
          title="Không tải được thông báo"
          description={errorText(list.error, 'Vui lòng thử lại.')}
          onRetry={() => void list.refetch()}
        />
      )}
      {list.data && items.length === 0 && (
        <EmptyState
          title="Chưa có thông báo"
          description="Khi có khoá học được chia sẻ, AI tạo xong hay đến giờ ôn thẻ, thông báo sẽ hiện ở đây."
        />
      )}
      <ul className="max-w-2xl divide-y divide-line">
        {items.map((n) => {
          const { text, href } = notificationText(n.type, n.payload);
          const body = (
            <>
              <p className={cn('text-sm', !n.readAt && 'font-semibold')}>{text}</p>
              <p className="mt-0.5 text-xs text-fg-subtle">{relativeTime(n.createdAt)}</p>
            </>
          );
          return (
            <li key={n.id} className="py-3">
              {href ? (
                <Link href={href} className="block rounded-control focus-ring hover:text-brand">
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
