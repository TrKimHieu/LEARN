import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { EmptyState, ErrorState, Icon, LoadingState, Screen, Txt } from '@/components/ui';
import { useCourses } from '@/features/courses/courses-api';
import { useDecks } from '@/features/flashcards/flashcards-api';
import { useMarkAllRead, useNotifications } from '@/features/notifications/notifications-api';
import { notificationText } from '@/features/notifications/notification-text';
import { errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

export default function NotificationsScreen() {
  const p = usePalette();
  const list = useNotifications();
  const markAll = useMarkAllRead();
  // Rời màn là đã đọc hết. Lúc còn đang xem thì giữ nguyên để dòng mới vẫn nổi bật.
  const leave = useRef(() => {});
  leave.current = () => {
    if ((list.data?.unread ?? 0) > 0) markAll.mutate();
  };
  useEffect(() => () => leave.current(), []);
  const items = list.data?.notifications ?? [];
  const courses = useCourses().data?.courses ?? [];
  const decks = useDecks().data?.decks ?? [];
  // Gộp các dòng giống hệt nhau; dòng mới nhất đứng đại diện.
  const rows = new Map<
    string,
    { n: (typeof items)[number]; text: string; href: Href | null; count: number; unread: boolean }
  >();
  for (const n of items) {
    const ai = 'kind' in n.payload ? n.payload : null;
    const name = ai
      ? ai.kind === 'COURSE'
        ? courses.find((c) => c.id === ai.courseId)?.title
        : decks.find((d) => d.id === ai.deckId)?.title
      : undefined;
    const { text, href } = notificationText(n.type, n.payload, name);
    const key = `${text}|${href ? JSON.stringify(href) : ''}`;
    const row = rows.get(key);
    if (row) {
      row.count += 1;
      row.unread ||= !n.readAt;
    } else rows.set(key, { n, text, href, count: 1, unread: !n.readAt });
  }

  return (
    <Screen onRefresh={() => list.refetch()}>
      {list.isLoading && <LoadingState label={tr('Đang tải thông báo')} />}
      {!list.data && !list.isLoading && (
        <ErrorState
          title={tr('Không tải được thông báo')}
          description={errorText(list.error, tr('Vui lòng thử lại.'))}
          onRetry={() => void list.refetch()}
        />
      )}
      {list.data && items.length === 0 && <EmptyState title={tr('Chưa có thông báo')} />}
      <View>
        {[...rows.values()].map(({ n, text, href, count, unread }) => {
          return (
            <Pressable
              key={n.id}
              disabled={!href}
              accessibilityRole={href ? 'link' : undefined}
              onPress={() => href && router.push(href as Href)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingVertical: space.md,
                borderBottomWidth: 1,
                borderColor: p.line,
              }}
            >
              <View style={{ flex: 1 }}>
                <Txt variant={unread ? 'bodyStrong' : 'body'}>{text}</Txt>
                <Txt variant="caption" tone="subtle">
                  {relativeTime(n.createdAt)}
                  {count > 1 ? ` · ${tr('{0} lần', count)}` : ''}
                </Txt>
              </View>
              {href && <Icon name="chevron-right" size={18} color={p.fgSubtle} />}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
