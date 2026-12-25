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
  LinkRow,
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
import { useLessonJob } from '@/features/ai/lesson-job';
import { totalChunks } from '@/features/ai/length-warning';
import { ActionBar } from '@/features/exercises/components/action-bar';
import {
  useCourse,
  useCourseDocuments,
  useDeleteCourse,
  useDropMissingCourse,
} from '@/features/courses/courses-api';
import { CourseDonePopup } from '@/features/courses/components/course-done-popup';
import { CourseLookSheet } from '@/features/courses/components/course-look-sheet';
import { CourseHeader } from '@/features/courses/components/course-header';
import { DocumentList } from '@/features/documents/components/document-list';
import { CourseLessons } from '@/features/learning/components/course-lessons';
import { useLessons } from '@/features/learning/learning-api';
import { CourseDownloadButton } from '@/features/offline/course-download-button';
import { confirmRemoveDownload } from '@/features/offline/confirm-remove-download';
import { useDownloads, useRemoveDownload } from '@/features/offline/downloads-api';
import { useCoursePath, usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { courseFinished } from '@/features/learning/path/path-logic';
import { useNextUp } from '@/features/learning/path/use-next-up';
import { useBlockUser } from '@/features/moderation/moderation-api';
import { courseRole } from '@/features/sharing/course-permissions';
import { SharePanel, useShareLinkSender } from '@/features/sharing/share-panel';
import {
  useCourseMembers,
  useHideCourse,
  useLeaveCourse,
  useUnhideCourse,
} from '@/features/sharing/sharing-api';
import { courseCode } from '@learn/contracts';
import { errorDetail, errorText, isNotFound } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

type Section = 'lessons' | 'documents' | 'share';
const SECTIONS = [
  { value: 'lessons', label: tr('Bài học') },
  { value: 'documents', label: tr('Tài liệu') },
  { value: 'share', label: tr('Chia sẻ') },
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
  const share = useShareLinkSender(courseId, course.data?.title ?? '', role?.canEdit ?? false);
  useDropMissingCourse(isNotFound(course.error));
  const hideCourse = useHideCourse(courseId);
  const unhideCourse = useUnhideCourse(courseId);
  const leaveCourse = useLeaveCourse(courseId);
  const blockUser = useBlockUser();
  const lessons = useLessons(courseId);
  const { jobId: activeJobId, checking, setJobId } = useLessonJob(courseId, role?.canEdit ?? false);
  const finishJob = useCallback(() => setJobId(null), [setJobId]);
  const patchPrefs = usePatchPrefs();
  const isActive = usePrefs().data?.activeCourseId === courseId;
  const next = useNextUp();
  const path = useCoursePath(courseId).data;
  const [doneOpen, setDoneOpen] = useState(false);
  const [section, setSection] = useState<Section>('lessons');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingLook, setEditingLook] = useState(false);
  const [sorting, setSorting] = useState(false);

  const docList = documents.data?.documents;
  const hasExtractedDoc = Boolean(docList?.some((d) => d.status === 'EXTRACTED'));
  const lessonList = lessons.data?.lessons ?? [];
  const completedCount = lessonList.filter((l) => l.progressStatus === 'COMPLETED').length;

  const refresh = () =>
    Promise.all([
      course.refetch(),
      documents.refetch(),
      lessons.refetch(),
      ...(role?.canEdit ? [members.refetch(), share.refetch()] : []),
    ]);

  const deleteCourse = useDeleteCourse(courseId);
  const downloaded = useDownloads().data?.some((d) => d.courseId === courseId) ?? false;
  const removeDownload = useRemoveDownload();
  const leave = () => {
    removeDownload.mutate(courseId);
    router.back();
  };
  const onRemoveDownload = async () => {
    if (await confirmRemoveDownload()) removeDownload.mutate(courseId);
  };
  const memberCount = members.data?.members.length ?? 0;
  const onDeleteCourse = async () => {
    const ok = await confirmAction({
      title: tr('Xoá khoá học này?'),
      message:
        tr('Bài học, bài tập và tài liệu của khoá sẽ bị xoá. Không hoàn tác được.') +
        (memberCount > 0
          ? ` ${tr('{0} người đang học sẽ mất quyền truy cập và nhận thông báo.', memberCount)}`
          : ''),
      confirmLabel: tr('Xoá khoá học'),
    });
    if (ok) deleteCourse.mutate(undefined, { onSuccess: leave });
  };
  const onHideCourse = async () => {
    const ok = await confirmAction({
      title: tr('Ẩn khoá này?'),
      message: tr(
        'Link chia sẻ bị tắt, người đang học vẫn học được. Mở lại bằng link cũ thì khoá hiện lại.',
      ),
      confirmLabel: tr('Ẩn khoá'),
    });
    if (ok) hideCourse.mutate(undefined, { onSuccess: () => router.back() });
  };
  const onLeaveCourse = async () => {
    const ok = await confirmAction({
      title: tr('Rời khoá học này?'),
      message: tr('Mở lại link chia sẻ thì khoá quay lại cùng tiến độ.'),
      confirmLabel: tr('Rời khoá'),
    });
    if (ok) leaveCourse.mutate(undefined, { onSuccess: leave });
  };
  const ownerId = course.data?.ownerId;
  const ownerName = course.data?.ownerName ?? '';
  const onBlockOwner = async (id: string) => {
    const ok = await confirmAction({
      title: tr('Chặn {0}?', ownerName),
      message: tr(
        'Bạn sẽ mất khoá học này và mọi khoá người này chia sẻ. Hai bên không vào được khoá của nhau. Bỏ chặn ở Tài khoản và bảo mật.',
      ),
      confirmLabel: tr('Chặn'),
    });
    if (ok) blockUser.mutate(id, { onSuccess: leave });
  };
  const removeError =
    deleteCourse.error ??
    hideCourse.error ??
    unhideCourse.error ??
    leaveCourse.error ??
    blockUser.error;

  if (course.isLoading) {
    return (
      <Screen>
        <View accessible accessibilityLabel={tr('Đang tải khoá học')} style={{ gap: space.lg }}>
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
        <Stack.Screen options={{ headerRight: undefined }} />
        <EmptyState
          title={tr('Không mở được khoá học')}
          description={tr('Khoá học đã bị chủ sở hữu xoá, hoặc bạn không còn quyền truy cập.')}
          action={{ label: tr('Quay lại'), onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  if (!course.data) {
    return (
      <Screen onRefresh={refresh}>
        <ErrorState
          title={tr('Không tải được khoá học')}
          description={errorText(course.error, tr('Vui lòng thử lại sau ít phút.'))}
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
  // Khoá chưa có bài: tiến độ hoặc thẻ sinh bài đứng ngay ở mục Bài học.
  const firstLessons =
    lessonList.length === 0 && Boolean(activeJobId || (lessons.data && hasExtractedDoc));
  const switchSection = (next: Section) => {
    setSorting(false);
    setSection(next);
    // Người khác vào bằng link lúc nào không báo: mở mục là lấy danh sách mới.
    if (next === 'share') void members.refetch();
  };
  const lessonsView = (
    <>
      {lessonList.length > 0 && (
        <Button
          label={tr('Thuật ngữ')}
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
      label={!isActive ? tr('Học khoá này') : next.finished ? tr('Ôn lại') : tr('Học tiếp')}
      icon="play"
      size="lg"
      fullWidth
      onPress={() => {
        if (isActive) return router.navigate(next.lesson);
        patchPrefs.mutate({ activeCourseId: courseId });
        router.navigate('/');
      }}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen onRefresh={refresh}>
        <Stack.Screen
          options={{
            // Tên đầy đủ nằm ngay dưới; ở đây chỉ cần tên viết tắt.
            title: course.data.code ?? courseCode(course.data.title),
            headerRight: () => (
              <IconButton icon="more" label={tr('Thêm')} onPress={() => setMenuOpen(true)} />
            ),
          }}
        />

        <CourseHeader
          course={course.data}
          lessonCount={lessonList.length}
          completedCount={completedCount}
        />
        {path && courseFinished(path) && (
          <LinkRow icon="trophy" label={tr('Đã học hết khoá')} onPress={() => setDoneOpen(true)} />
        )}
        {doneOpen && <CourseDonePopup courseId={courseId} onClose={() => setDoneOpen(false)} />}
        {role?.isViewer && (
          <Notice icon="users">{tr('Của {0}', course.data.ownerName ?? '')}</Notice>
        )}
        {role?.hidden && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Notice icon="eye-off" style={{ flex: 1 }}>
              {tr('Đã ẩn')}
            </Notice>
            <Button
              label={tr('Hiện lại')}
              variant="secondary"
              size="sm"
              loading={unhideCourse.isPending}
              onPress={() => unhideCourse.mutate()}
            />
          </View>
        )}
        {removeDownload.error && (
          <InlineError>{tr('Không xoá được bản tải, vui lòng thử lại.')}</InlineError>
        )}
        {removeError && (
          <InlineError>
            {errorText(removeError, tr('Không thực hiện được, vui lòng thử lại.'))}
          </InlineError>
        )}

        {role?.canEdit ? (
          <>
            <Segmented
              label={tr('Mục')}
              value={section}
              options={SECTIONS}
              onChange={switchSection}
            />

            {section === 'lessons' && !firstLessons && lessonsView}

            {section === 'documents' && (
              <View style={{ gap: space.md }}>
                <Button
                  label={tr('Thêm tài liệu')}
                  icon="upload"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.push(routes.addDocument(courseId))}
                />
                <DocumentList
                  courseId={courseId}
                  documents={docList}
                  isLoading={documents.isLoading}
                  error={documents.data ? null : (documents.error ?? true)}
                  onRetry={() => void documents.refetch()}
                />
              </View>
            )}

            {/* Luôn mount, chỉ ẩn: gỡ ra thì ngừng theo dõi job sinh bài, và bấm sinh được lần hai. */}
            <View
              style={
                section === 'documents' || (section === 'lessons' && (activeJobId || firstLessons))
                  ? undefined
                  : { display: 'none' }
              }
            >
              {activeJobId ? (
                <AiJobProgress jobId={activeJobId} onDone={finishJob} />
              ) : (
                <GenerateLessonsCard
                  courseId={courseId}
                  hasExtractedDoc={hasExtractedDoc}
                  chunkCount={totalChunks(docList)}
                  documentsLoading={documents.isLoading}
                  busy={checking}
                  onStarted={setJobId}
                />
              )}
            </View>

            {/* Luôn mount, chỉ ẩn: gỡ ra thì phát Bluetooth/ghi NFC đang chạy sẽ dừng. */}
            <View style={section === 'share' ? undefined : { display: 'none' }}>
              <SharePanel courseId={courseId} share={share} />
            </View>
          </>
        ) : (
          lessonsView
        )}

        <FeedbackPrompt
          when={Boolean(role?.canEdit) && section === 'lessons' && completedCount > 0}
          title={tr('Bài học AI soạn thế nào?')}
          items={[
            {
              topic: 'LESSON_GENERATION',
              subjectId: courseId,
              question: 'USEFULNESS',
              label: tr('Bài học có hữu ích không?'),
            },
          ]}
        />

        <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
          <MenuGroup>
            {role?.canEdit && (
              <MenuItem
                icon="edit"
                label={tr('Đổi ảnh, tên viết tắt')}
                onPress={fromMenu(() => setTimeout(() => setEditingLook(true), SHEET_CLOSE_MS))}
              />
            )}
            {role?.canEdit && lessonList.length > 1 && (
              <MenuItem
                icon="list"
                label={tr('Sắp xếp bài')}
                onPress={fromMenu(() => {
                  setSection('lessons');
                  setSorting(true);
                })}
              />
            )}
            {downloaded && (
              <MenuItem
                icon="x"
                label={tr('Xoá bản tải trên máy')}
                onPress={fromMenu(() => void onRemoveDownload())}
              />
            )}
            {role?.isViewer && (
              <MenuItem
                icon="flag"
                label={tr('Báo cáo vi phạm')}
                onPress={fromMenu(() =>
                  router.push(routes.report('COURSE', courseId, course.data.title)),
                )}
              />
            )}
            {!role?.isViewer &&
              (role?.hidden ? (
                <MenuItem
                  icon="eye"
                  label={tr('Hiện lại')}
                  disabled={unhideCourse.isPending}
                  onPress={fromMenu(() => unhideCourse.mutate())}
                />
              ) : (
                <MenuItem
                  icon="eye-off"
                  label={tr('Ẩn khoá')}
                  disabled={hideCourse.isPending}
                  onPress={fromMenu(() => void onHideCourse())}
                />
              ))}
          </MenuGroup>
          <MenuGroup>
            {role?.isViewer && ownerId && (
              <MenuItem
                icon="prohibit"
                label={tr('Chặn {0}', ownerName)}
                tone="bad"
                disabled={blockUser.isPending}
                onPress={fromMenu(() => void onBlockOwner(ownerId))}
              />
            )}
            {role?.isViewer ? (
              <MenuItem
                icon="logout"
                label={tr('Rời khoá học')}
                tone="bad"
                disabled={leaveCourse.isPending}
                onPress={fromMenu(() => void onLeaveCourse())}
              />
            ) : (
              <MenuItem
                icon="trash"
                label={tr('Xoá khoá học')}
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
      {role?.canEdit && section === 'share' ? (
        <ActionBar>
          <View style={{ flex: 1, gap: space.sm }}>
            {Boolean(share.error) && (
              <InlineError>
                {errorText(share.error, tr('Không gửi được link, vui lòng thử lại.'))}
              </InlineError>
            )}
            <Button
              label={tr('Gửi link')}
              icon="share"
              size="lg"
              fullWidth
              loading={share.sending}
              onPress={share.send}
            />
          </View>
        </ActionBar>
      ) : (
        lessonList.length > 0 && (
          <ActionBar>
            <View style={{ flex: 1 }}>
              {/* Đang sắp xếp thì nút chính là lối thoát, không giấu trong ⋯. */}
              {sorting && lessonList.length > 1 ? (
                <Button label={tr('Xong')} size="lg" fullWidth onPress={() => setSorting(false)} />
              ) : (
                <CourseDownloadButton courseId={courseId}>{study}</CourseDownloadButton>
              )}
            </View>
          </ActionBar>
        )
      )}
    </View>
  );
}
