import { router, type Href } from 'expo-router';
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
  Screen,
  Txt,
} from '@/components/ui';
import { useCourses } from '@/features/courses/courses-api';
import { usePrefs } from '@/features/learning/path/path-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { radius, space } from '@/theme/tokens';

/** Tab Khoá học: mọi khoá, tạo khoá từ tài liệu, thêm tài liệu, mở Quản lý khoá. */
export default function CoursesScreen() {
  const courses = useCourses();
  const activeId = usePrefs().data?.activeCourseId ?? null;
  const list = [...(courses.data?.courses ?? [])].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const create = () => router.push(routes.newCourse);

  return (
    <Screen topInset onRefresh={() => courses.refetch()}>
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
          description="Tải lên một tài liệu, AI chia thành chương và bài học cho bạn."
          action={{ label: 'Tạo khoá từ tài liệu', icon: 'upload', onPress: create }}
        />
      )}
      {list.length > 0 && (
        <View style={{ gap: space.md }}>
          {list.map((c) => (
            <Card
              key={c.id}
              style={styles.row}
              onPress={() => router.push(routes.course(c.id))}
              accessibilityLabel={`${c.title}, ${c.progress.completed}/${c.progress.total} bài, ${c.documentCount} tài liệu. Quản lý`}
            >
              <CourseCover
                id={c.id}
                title={c.title}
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
                {c.id === activeId && <Badge label="Đang học" />}
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
