import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  EmptyState,
  ErrorState,
  InlineError,
  Notice,
  Screen,
  SectionTitle,
  Skeleton,
} from '@/components/ui';
import { AiJobProgress } from '@/features/ai/components/ai-job-progress';
import { GenerateLessonsCard } from '@/features/ai/components/generate-lessons-card';
import { useCourse, useCourseDocuments, useDeleteCourse } from '@/features/courses/courses-api';
import { CourseHeader } from '@/features/courses/components/course-header';
import { DocumentList } from '@/features/documents/components/document-list';
import { CourseLessons } from '@/features/learning/components/course-lessons';
import { useLessons } from '@/features/learning/learning-api';
import { usePatchPrefs } from '@/features/learning/path/path-api';
import { courseRole } from '@/features/sharing/course-permissions';
import { SharePanel } from '@/features/sharing/share-panel';
import {
  useCourseMembers,
  useHideCourse,
  useLeaveCourse,
  useUnhideCourse,
} from '@/features/sharing/sharing-api';
import { errorDetail, errorText, isNotFound } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';

/**
 * Quản lý khoá (G7 §5.7): học khoá này, tài liệu, sinh bài, bài học (sửa/sắp xếp), chia sẻ, vùng nguy
 * hiểm. Lộ trình để học nằm ở tab Học.
 */
export default function CourseDetailScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const course = useCourse(courseId);
  const role = course.data ? courseRole(course.data) : null;
  // Người được chia sẻ không xem tài liệu gốc (API trả 404) — không hỏi.
  const documents = useCourseDocuments(courseId, role?.canEdit ?? false);
  const members = useCourseMembers(courseId, course.data?.access === 'OWNER');
  const hideCourse = useHideCourse(courseId);
  const unhideCourse = useUnhideCourse(courseId);
  const leaveCourse = useLeaveCourse(courseId);
  const lessons = useLessons(courseId);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const patchPrefs = usePatchPrefs();
  const [askGeneration, setAskGeneration] = useState(false);

  const docList = documents.data?.documents;
  const hasExtractedDoc = Boolean(docList?.some((d) => d.status === 'EXTRACTED'));
  const lessonList = lessons.data?.lessons ?? [];
  const completedCount = lessonList.filter((l) => l.progressStatus === 'COMPLETED').length;

  const refetchLessons = lessons.refetch;
  const handleJobDone = useCallback(
    (result: { succeeded: boolean }) => {
      setActiveJobId(null);
      if (result.succeeded) {
        setAskGeneration(true);
        void refetchLessons();
      }
    },
    [refetchLessons],
  );

  const refresh = () => Promise.all([course.refetch(), documents.refetch(), lessons.refetch()]);

  const deleteCourse = useDeleteCourse(courseId);
  const memberCount = members.data?.members.length ?? 0;
  const onDeleteCourse = async () => {
    const ok = await confirmAction({
      title: 'Xoá hẳn khóa học này?',
      message: `Bài học, bài tập và tài liệu của khóa sẽ bị xoá. Không hoàn tác được.${
        memberCount > 0
          ? ` ${memberCount} người đang học sẽ mất quyền truy cập và nhận thông báo.`
          : ''
      }`,
      confirmLabel: 'Xoá hẳn',
    });
    if (ok) deleteCourse.mutate(undefined, { onSuccess: () => router.back() });
  };
  const onHideCourse = async () => {
    const ok = await confirmAction({
      title: 'Gỡ khỏi danh sách của bạn?',
      message:
        'Link chia sẻ bị tắt, người đang học vẫn học được. Mở lại bằng link cũ thì khoá hiện lại.',
      confirmLabel: 'Gỡ khỏi danh sách',
    });
    if (ok) hideCourse.mutate(undefined, { onSuccess: () => router.back() });
  };
  const onLeaveCourse = async () => {
    const ok = await confirmAction({
      title: 'Gỡ khoá học khỏi danh sách của bạn?',
      message: 'Khoá học gốc không bị xoá. Mở lại link chia sẻ thì khoá quay lại cùng tiến độ.',
      confirmLabel: 'Gỡ',
    });
    if (ok) leaveCourse.mutate(undefined, { onSuccess: () => router.back() });
  };
  const removeError = deleteCourse.error ?? hideCourse.error ?? leaveCourse.error;

  if (course.isLoading) {
    return (
      <Screen>
        <View accessible accessibilityLabel="Đang tải khóa học" style={{ gap: space.lg }}>
          <Skeleton height={140} />
          <Skeleton height={36} width="70%" />
          <Skeleton height={220} />
        </View>
      </Screen>
    );
  }

  if (isNotFound(course.error)) {
    return (
      <Screen>
        <EmptyState
          title="Không mở được khoá học"
          description="Khoá học đã bị chủ sở hữu xoá, hoặc bạn không còn quyền truy cập."
          action={{ label: 'Quay lại', onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  if (course.isError || !course.data) {
    return (
      <Screen onRefresh={refresh}>
        <ErrorState
          title="Không tải được khóa học"
          description={errorText(course.error, 'Vui lòng thử lại sau ít phút.')}
          detail={errorDetail(course.error)}
          onRetry={() => void course.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={refresh}>
      <Stack.Screen options={{ title: course.data.title }} />

      <CourseHeader
        course={course.data}
        lessonCount={lessonList.length}
        completedCount={completedCount}
        documentCount={role?.canEdit ? (docList?.length ?? 0) : null}
      />
      <Button
        label="Học khoá này"
        icon="play"
        size="lg"
        fullWidth
        onPress={() => {
          patchPrefs.mutate({ activeCourseId: courseId });
          router.navigate('/');
        }}
      />

      {role?.isViewer && (
        <Notice icon="users">{`Được chia sẻ bởi ${course.data.ownerName ?? ''}. Bạn chỉ học, không sửa được khoá này.`}</Notice>
      )}
      {role?.hidden && (
        <View style={{ gap: space.sm }}>
          <Notice icon="eye-off">
            Bạn đã gỡ khoá này khỏi danh sách. Người được chia sẻ vẫn học được; muốn sửa thì hiện
            lại.
          </Notice>
          <Button
            label="Hiện lại"
            size="sm"
            loading={unhideCourse.isPending}
            onPress={() => unhideCourse.mutate()}
            style={{ alignSelf: 'flex-start' }}
          />
        </View>
      )}

      <FeedbackPrompt
        when={askGeneration}
        title="Bài học AI vừa sinh thế nào?"
        items={[
          {
            topic: 'LESSON_GENERATION',
            subjectId: courseId,
            question: 'USEFULNESS',
            label: 'Bài học vừa sinh có hữu ích không?',
          },
        ]}
      />

      {role?.canEdit && (
        <>
          <View style={{ gap: space.md }}>
            <SectionTitle title={`Tài liệu (${docList?.length ?? 0})`} />
            <Button
              label="Thêm tài liệu"
              icon="upload"
              variant="secondary"
              fullWidth
              onPress={() => router.push(routes.addDocument(courseId))}
            />
            <DocumentList
              documents={docList}
              isLoading={documents.isLoading}
              error={documents.isError ? documents.error : null}
              onRetry={() => void documents.refetch()}
            />
          </View>

          {activeJobId ? (
            <AiJobProgress jobId={activeJobId} onDone={handleJobDone} />
          ) : (
            <GenerateLessonsCard
              courseId={courseId}
              hasExtractedDoc={hasExtractedDoc}
              documentsLoading={documents.isLoading}
              busy={false}
              onStarted={setActiveJobId}
            />
          )}

          <View>
            <SectionTitle
              title="Bài học"
              description="Mũi tên đổi thứ tự. Chạm để mở hoặc sửa bài."
            />
            <CourseLessons courseId={courseId} hasExtractedDoc={hasExtractedDoc} canEdit />
          </View>

          <SharePanel courseId={courseId} courseTitle={course.data.title} />
        </>
      )}

      <SectionTitle title="Vùng nguy hiểm" />
      {role?.isViewer ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Button
            label="Gỡ khỏi khoá học của tôi"
            variant="secondary"
            icon="x"
            loading={leaveCourse.isPending}
            onPress={() => void onLeaveCourse()}
          />
          <Button
            label="Báo cáo vi phạm"
            variant="ghost"
            icon="flag"
            onPress={() => router.push(routes.report('COURSE', courseId, course.data.title))}
          />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {!role?.hidden && (
            <Button
              label="Gỡ khỏi danh sách"
              variant="secondary"
              icon="eye-off"
              loading={hideCourse.isPending}
              onPress={() => void onHideCourse()}
            />
          )}
          <Button
            label="Xoá hẳn"
            variant="danger"
            icon="trash"
            loading={deleteCourse.isPending}
            onPress={() => void onDeleteCourse()}
          />
        </View>
      )}
      {removeError && (
        <InlineError>
          {errorText(removeError, 'Không thực hiện được, vui lòng thử lại.')}
        </InlineError>
      )}
    </Screen>
  );
}
