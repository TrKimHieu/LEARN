import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Button, EmptyState, ErrorState, LoadingState, Screen, Txt } from '@/components/ui';
import { useMarkAllRead, useNotifications } from '@/features/notifications/notifications-api';
import { notificationText } from '@/features/notifications/notification-text';
import { errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

export default function NotificationsScreen() {
  const p = usePalette();
  const list = useNotifications();
  const markAll = useMarkAllRead();
  const items = list.data?.notifications ?? [];

  return (
    <Screen onRefresh={() => list.refetch()}>
      {(list.data?.unread ?? 0) > 0 && (
        <Button
          label="Đánh dấu đã đọc tất cả"
          variant="secondary"
          size="sm"
          loading={markAll.isPending}
          onPress={() => markAll.mutate()}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
      {list.isLoading && <LoadingState label="Đang tải thông báo" />}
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
      <View>
        {items.map((n) => {
          const { text, href } = notificationText(n.type, n.payload);
          return (
            <Pressable
              key={n.id}
              disabled={!href}
              accessibilityRole={href ? 'link' : undefined}
              onPress={() => href && router.push(href as Href)}
              style={{ paddingVertical: space.md, borderBottomWidth: 1, borderColor: p.line }}
            >
              <Txt variant={n.readAt ? 'body' : 'bodyStrong'}>{text}</Txt>
              <Txt variant="caption" tone="subtle">
                {relativeTime(n.createdAt)}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
