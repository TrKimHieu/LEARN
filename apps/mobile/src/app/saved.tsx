import type { Bookmark } from '@learn/contracts';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import {
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  ListScreen,
  LoadingState,
  SearchField,
  Txt,
} from '@/components/ui';
import { SaveSheet } from '@/features/study/components/save-sheet';
import { useBookmarks } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Bài học và câu hỏi đã lưu kèm ghi chú (spec §4 5.4). */
export default function SavedScreen() {
  const saved = useBookmarks();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Bookmark | null>(null);
  const all = saved.data?.bookmarks ?? [];
  const shown = all.filter((b) =>
    matchesSearch([b.prompt, b.lessonTitle, b.courseTitle, b.note].join(' '), query),
  );
  return (
    <>
      <ListScreen
        width="reading"
        data={shown}
        keyOf={(b) => b.id}
        onRefresh={() => saved.refetch()}
        header={
          <>
            <SearchField
              label={tr('Tìm mục đã lưu')}
              count={all.length}
              value={query}
              onChange={setQuery}
            />
            {saved.isLoading && (
              <LoadingState rows={3} height={84} label={tr('Đang tải mục đã lưu')} />
            )}
            {!saved.data && !saved.isLoading && (
              <ErrorState
                title={tr('Không tải được mục đã lưu')}
                description={errorText(saved.error, tr('Vui lòng thử lại.'))}
                onRetry={() => void saved.refetch()}
              />
            )}
            {saved.data && shown.length === 0 && (
              <EmptyState
                compact={all.length > 0}
                title={all.length ? tr('Không có kết quả') : tr('Chưa lưu mục nào')}
              />
            )}
          </>
        }
        renderItem={(b) => (
          <Card style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('{0}. Mở bài học', b.prompt ?? b.lessonTitle)}
              onPress={() => router.push(routes.lesson(b.courseId, b.lessonId))}
              style={{ flex: 1, gap: space.xs }}
            >
              <Txt variant="smallStrong">{b.prompt ?? b.lessonTitle}</Txt>
              {b.note && <Txt variant="small">{b.note}</Txt>}
              <Txt variant="caption" tone="subtle">
                {b.prompt ? `${b.courseTitle} · ${b.lessonTitle}` : b.courseTitle}
              </Txt>
            </Pressable>
            <IconButton icon="edit" label={tr('Sửa ghi chú')} onPress={() => setEditing(b)} />
          </Card>
        )}
      />
      <SaveSheet
        target={
          editing && {
            lessonId: editing.lessonId,
            ...(editing.questionId ? { questionId: editing.questionId } : {}),
          }
        }
        onClose={() => setEditing(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
