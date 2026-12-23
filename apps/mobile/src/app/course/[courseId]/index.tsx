import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  InlineError,
  Notice,
  Screen,
  Segmented,
  MenuGroup,
  MenuItem,
  Sheet,
  SHEET_CLOSE_MS,
  Skeleton,
} from '@/components/ui';
import { AiJobProgress } from '@/features/ai/components/ai-job-progress';
import { GenerateLessonsCard } from '@/features/ai/components/generate-lessons-card';
import { totalChunks } from '@/features/ai/length-warning';
import { useCourse, useCourseDocuments, useDeleteCourse } from '@/features/courses/courses-api';
import { CourseLookSheet } from '@/features/courses/components/course-look-sheet';
import { CourseHeader } from '@/features/courses/components/course-header';
import { DocumentList } from '@/features/documents/components/document-list';
import { CourseLessons } from '@/features/learning/components/course-lessons';
import { useLessons } from '@/features/learning/learning-api';
import { CourseDownloadButton } from '@/features/offline/course-download-button';
import { useDownloads, useRemoveDownload } from '@/features/offline/downloads-api';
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

type Section = 'lessons' | 'documents' | 'share';
const SECTIONS = [
  { value: 'lessons', label: 'Bài học' },
  { value: 'documents', label: 'Tài liệu' },
  { value: 'share', label: 'Chia sẻ' },
] as const;

/**
 * Quản lý khoá: nút học khoá này và ba mục Bài học · Tài liệu · Chia sẻ. Việc hiếm (sắp xếp, ẩn,
 * xoá, rời, báo cáo) nằm trong menu ⋯. Lộ trình để học nằm ở tab Học.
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
  const [section, setSection] = useState<Section>('lessons');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingLook, setEditingLook] = useState(false);
  const [sorting, setSorting] = useState(false);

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
  const downloaded = useDownloads().data?.some((d) => d.courseId === courseId) ?? false;
  const removeDownload = useRemoveDownload();
  const leave = () => {
    removeDownload.mutate(courseId);
    router.back();
  };
  const memberCount = members.data?.members.length ?? 0;
  const onDeleteCourse = async () => {
    const ok = await confirmAction({
      title: 'Xoá khoá học này?',
      message: `Bài học, bài tập và tài liệu của khoá sẽ bị xoá. Không hoàn tác được.${
        memberCount > 0
          ? ` ${memberCount} người đang học sẽ mất quyền truy cập và nhận thông báo.`
          : ''
      }`,
      confirmLabel: 'Xoá khoá học',
    });
    if (ok) deleteCourse.mutate(undefined, { onSuccess: leave });
  };
  const onHideCourse = async () => {
    const ok = await confirmAction({
      title: 'Ẩn khoá này?',
      message:
        'Link chia sẻ bị tắt, người đang học vẫn học được. Mở lại bằng link cũ thì khoá hiện lại.',
      confirmLabel: 'Ẩn khoá',
    });
    if (ok) hideCourse.mutate(undefined, { onSuccess: () => router.back() });
  };
  const onLeaveCourse = async () => {
    const ok = await confirmAction({
      title: 'Rời khoá học này?',
      message: 'Khoá học gốc không bị xoá. Mở lại link chia sẻ thì khoá quay lại cùng tiến độ.',
      confirmLabel: 'Gỡ',
    });
    if (ok) leaveCourse.mutate(undefined, { onSuccess: leave });
  };
  const removeError =
    deleteCourse.error ?? hideCourse.error ?? unhideCourse.error ?? leaveCourse.error;

  if (course.isLoading) {
    return (
      <Screen>
        <View accessible accessibilityLabel="Đang tải khoá học" style={{ gap: space.lg }}>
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
          title="Không tải được khoá học"
          description={errorText(course.error, 'Vui lòng thử lại sau ít phút.')}
          detail={errorDetail(course.error)}
          onRetry={() => void course.refetch()}
        />
      </Screen>
    );
  }

  // Đóng menu trước khi mở hộp xác nhận hoặc màn khác.
  const fromMenu = (run: () => void) => () => {
    setMenuOpen(false);
    run();
  };
  const switchSection = (next: Section) => {
    setSorting(false);
    setSection(next);
  };
  const lessonsView = (
    <>
      {lessonList.length > 0 && (
        <Button
          label="Thuật ngữ"
          icon="book"
          variant="secondary"
          fullWidth
          onPress={() => router.push(routes.concepts(courseId))}
        />
      )}
      <CourseLessons
        courseId={courseId}
        hasExtractedDoc={hasExtractedDoc}
        canEdit={role?.canEdit ?? false}
        onOpenDocuments={() => switchSection('documents')}
        sorting={sorting && lessonList.length > 1}
      />
    </>
  );

  const study = (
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
  );

  return (
    <Screen onRefresh={refresh}>
      <Stack.Screen
        options={{
          title: course.data.title,
          headerRight: () => (
            <IconButton icon="more" label="Thêm" onPress={() => setMenuOpen(true)} size={44} />
          ),
        }}
      />

      <CourseHeader
        course={course.data}
        lessonCount={lessonList.length}
        completedCount={completedCount}
      />
      {lessonList.length > 0 ? (
        <CourseDownloadButton courseId={courseId}>{study}</CourseDownloadButton>
      ) : (
        study
      )}

      {role?.isViewer && <Notice icon="users">{`Của ${course.data.ownerName ?? ''}`}</Notice>}
      {role?.hidden && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Notice icon="eye-off" style={{ flex: 1 }}>
            Đã ẩn
          </Notice>
          <Button
            label="Hiện lại"
            variant="secondary"
            size="sm"
            loading={unhideCourse.isPending}
            onPress={() => unhideCourse.mutate()}
          />
        </View>
      )}
      {removeError && (
        <InlineError>
          {errorText(removeError, 'Không thực hiện được, vui lòng thử lại.')}
        </InlineError>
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

      {role?.canEdit ? (
        <>
          <Segmented label="Mục" value={section} options={SECTIONS} onChange={switchSection} />

          {section === 'lessons' && lessonsView}

          {section === 'documents' && (
            <View style={{ gap: space.md }}>
              <Button
                label="Thêm tài liệu"
                icon="upload"
                variant="secondary"
                fullWidth
                onPress={() => router.push(routes.addDocument(courseId))}
              />
              <DocumentList
                courseId={courseId}
                documents={docList}
                isLoading={documents.isLoading}
                error={documents.isError ? documents.error : null}
                onRetry={() => void documents.refetch()}
              />
            </View>
          )}

          {/* Luôn mount, chỉ ẩn: gỡ ra thì ngừng theo dõi job sinh bài, và bấm sinh được lần hai. */}
          <View style={section === 'documents' ? undefined : { display: 'none' }}>
            {activeJobId ? (
              <AiJobProgress jobId={activeJobId} onDone={handleJobDone} />
            ) : (
              <GenerateLessonsCard
                courseId={courseId}
                hasExtractedDoc={hasExtractedDoc}
                chunkCount={totalChunks(docList)}
                documentsLoading={documents.isLoading}
                busy={false}
                onStarted={setActiveJobId}
              />
            )}
          </View>

          {/* Luôn mount, chỉ ẩn: gỡ ra thì phát Bluetooth/ghi NFC đang chạy sẽ dừng. */}
          <View style={section === 'share' ? undefined : { display: 'none' }}>
            <SharePanel courseId={courseId} courseTitle={course.data.title} />
          </View>
        </>
      ) : (
        lessonsView
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <MenuGroup>
          {role?.canEdit && (
            <MenuItem
              icon="edit"
              label="Đổi ảnh, tên viết tắt"
              onPress={fromMenu(() => setTimeout(() => setEditingLook(true), SHEET_CLOSE_MS))}
            />
          )}
          {role?.canEdit && lessonList.length > 1 && (
            <MenuItem
              icon={sorting ? 'check' : 'list'}
              label={sorting ? 'Xong sắp xếp' : 'Sắp xếp bài'}
              onPress={fromMenu(() => {
                setSection('lessons');
                setSorting(!sorting);
              })}
            />
          )}
          {downloaded && (
            <MenuItem
              icon="x"
              label="Xoá bản tải trên máy"
              onPress={fromMenu(() => removeDownload.mutate(courseId))}
            />
          )}
          {role?.isViewer && (
            <MenuItem
              icon="flag"
              label="Báo cáo vi phạm"
              onPress={fromMenu(() =>
                router.push(routes.report('COURSE', courseId, course.data.title)),
              )}
            />
          )}
          {!role?.isViewer &&
            (role?.hidden ? (
              <MenuItem
                icon="eye"
                label="Hiện lại"
                disabled={unhideCourse.isPending}
                onPress={fromMenu(() => unhideCourse.mutate())}
              />
            ) : (
              <MenuItem
                icon="eye-off"
                label="Ẩn khoá"
                disabled={hideCourse.isPending}
                onPress={fromMenu(() => void onHideCourse())}
              />
            ))}
        </MenuGroup>
        <MenuGroup>
          {role?.isViewer ? (
            <MenuItem
              icon="logout"
              label="Rời khoá học"
              tone="bad"
              disabled={leaveCourse.isPending}
              onPress={fromMenu(() => void onLeaveCourse())}
            />
          ) : (
            <MenuItem
              icon="trash"
              label="Xoá khoá học"
              tone="bad"
              disabled={deleteCourse.isPending}
              onPress={fromMenu(() => void onDeleteCourse())}
            />
          )}
        </MenuGroup>
      </Sheet>
      <CourseLookSheet
        open={editingLook}
        onClose={() => setEditingLook(false)}
        course={course.data}
      />
    </Screen>
  );
}
