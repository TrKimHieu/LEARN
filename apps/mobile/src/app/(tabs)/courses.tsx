import { router, type Href } from 'expo-router';
import type { CourseSummary } from '@/contracts';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ListScreen,
  SearchField,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { useCourses } from '@/features/courses/courses-api';
import { useDownloads } from '@/features/offline/downloads-api';
import { usePrefs } from '@/features/learning/path/path-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { radius, space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Khoá được chia sẻ thì ghi chủ khoá: người nhận không xem được tài liệu gốc. */
const origin = (c: CourseSummary) =>
  c.access === 'VIEWER' ? tr('Của {0}', c.ownerName ?? '') : tr('{0} tài liệu', c.documentCount);

/** Tab Khoá học: mọi khoá, tạo khoá từ tài liệu, thêm tài liệu, mở Quản lý khoá. */
export default function CoursesScreen() {
  const courses = useCourses();
  const activeId = usePrefs().data?.activeCourseId ?? null;
  const list = [...(courses.data?.courses ?? [])].sort(
    (a, b) =>
      Number(b.id === activeId) - Number(a.id === activeId) ||
      b.updatedAt.localeCompare(a.updatedAt),
  );
  const downloaded = new Set(useDownloads().data?.map((d) => d.courseId));
  const [query, setQuery] = useState('');
  const shown = list.filter((c) => matchesSearch(c.title, query));
  const create = () => router.push(routes.newCourse);

  return (
    <View style={{ flex: 1 }}>
      <ListScreen
        grid
        topInset
        data={shown}
        keyOf={(c) => c.id}
        onRefresh={() => courses.refetch()}
        header={
          <>
            {courses.isLoading && (
              <LoadingState rows={3} height={84} label={tr('Đang tải khoá học')} />
            )}
            {!courses.data && !courses.isLoading && (
              <ErrorState
                title={tr('Không tải được khoá học')}
                description={errorText(courses.error, tr('Vui lòng thử lại.'))}
                detail={errorDetail(courses.error)}
                onRetry={() => void courses.refetch()}
              />
            )}
            {courses.data && list.length === 0 && <EmptyState title={tr('Chưa có khoá học nào')} />}
            <SearchField
              label={tr('Tìm khoá học')}
              count={list.length}
              value={query}
              onChange={setQuery}
            />
            {list.length > 0 && shown.length === 0 && (
              <EmptyState compact title={tr('Không có kết quả')} />
            )}
          </>
        }
        renderItem={(c) => (
          <Card
            style={styles.row}
            onPress={() => router.push(routes.course(c.id))}
            accessibilityLabel={tr(
              '{0}, {1}/{2} bài, {3}. Quản lý',
              c.title,
              c.progress.completed,
              c.progress.total,
              origin(c),
            )}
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
                {`${c.progress.total > 0 ? tr('{0}/{1} bài', c.progress.completed, c.progress.total) : tr('Chưa có bài học')} · ${origin(c)}`}
              </Txt>
              {(c.id === activeId || downloaded.has(c.id)) && (
                <View style={styles.badges}>
                  {c.id === activeId && <Badge label={tr('Đang học')} />}
                  {downloaded.has(c.id) && <Badge label={tr('Đã tải')} icon="download" />}
                </View>
              )}
            </View>
          </Card>
        )}
      />
      <ActionBar inTabs>
        {Platform.OS !== 'web' && (
          <Button
            label={tr('Nhận chia sẻ')}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push('/share/nearby' as Href)}
          />
        )}
        <Button label={tr('Tạo khoá mới')} style={{ flex: 1 }} onPress={create} />
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  // flexGrow: thẻ cùng hàng trong lưới cao bằng nhau.
  row: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  badges: { flexDirection: 'row', gap: space.xs },
});
