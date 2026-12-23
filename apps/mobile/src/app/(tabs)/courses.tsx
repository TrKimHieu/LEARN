import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  ListScreen,
  SearchField,
  Txt,
} from '@/components/ui';
import { useCourses } from '@/features/courses/courses-api';
import { useDownloads } from '@/features/offline/downloads-api';
import { usePrefs } from '@/features/learning/path/path-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { radius, space } from '@/theme/tokens';

/** Tab Khoá học: mọi khoá, tạo khoá từ tài liệu, thêm tài liệu, mở Quản lý khoá. */
export default function CoursesScreen() {
  const courses = useCourses();
  const activeId = usePrefs().data?.activeCourseId ?? null;
  const list = [...(courses.data?.courses ?? [])].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const downloaded = new Set(useDownloads().data?.map((d) => d.courseId));
  const [query, setQuery] = useState('');
  const shown = list.filter((c) => matchesSearch(c.title, query));
  const create = () => router.push(routes.newCourse);

  return (
    <ListScreen
      topInset
      data={shown}
      keyOf={(c) => c.id}
      onRefresh={() => courses.refetch()}
      header={
        <>
          <View style={styles.actions}>
            {Platform.OS !== 'web' && (
              <Button
                label="Nhận chia sẻ"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/share/nearby' as Href)}
              />
            )}
            <View style={{ flex: 1 }} />
            <IconButton icon="plus" label="Tạo khoá mới" onPress={create} size={44} />
          </View>
          {courses.isLoading && <LoadingState rows={3} height={84} label="Đang tải khoá học" />}
          {courses.isError && (
            <ErrorState
              title="Không tải được khoá học"
              description={errorText(courses.error, 'Vui lòng thử lại.')}
              detail={errorDetail(courses.error)}
              onRetry={() => void courses.refetch()}
            />
          )}
          {courses.data && list.length === 0 && (
            <EmptyState
              title="Chưa có khoá học nào"
              action={{ label: 'Tạo khoá từ tài liệu', icon: 'upload', onPress: create }}
            />
          )}
          <SearchField label="Tìm khoá học" count={list.length} value={query} onChange={setQuery} />
          {list.length > 0 && shown.length === 0 && <EmptyState compact title="Không có kết quả" />}
        </>
      }
      renderItem={(c) => (
        <Card
          style={styles.row}
          onPress={() => router.push(routes.course(c.id))}
          accessibilityLabel={`${c.title}, ${c.progress.completed}/${c.progress.total} bài, ${c.documentCount} tài liệu. Quản lý`}
        >
          <CourseCover
            id={c.id}
            title={c.title}
            image={c.coverImage}
            style={{ width: 52, height: 52, borderRadius: radius.control }}
            initialSize={22}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="smallStrong" numberOfLines={3}>
              {c.title}
            </Txt>
            <Txt variant="caption" tone="subtle">
              {`${c.progress.completed}/${c.progress.total} bài · ${c.documentCount} tài liệu`}
            </Txt>
            {(c.id === activeId || downloaded.has(c.id)) && (
              <View style={styles.badges}>
                {c.id === activeId && <Badge label="Đang học" />}
                {downloaded.has(c.id) && <Badge label="Đã tải" icon="download" />}
              </View>
            )}
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badges: { flexDirection: 'row', gap: space.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
