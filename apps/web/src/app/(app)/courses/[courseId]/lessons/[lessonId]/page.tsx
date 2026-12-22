'use client';

import { UserText } from '@/components/ui/user-text';
import { usePomodoro } from '@/features/flashcards/pomodoro-session';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useLesson,
  useLessons,
  usePatchLesson,
  useDeleteLesson,
  useExercise,
  useStartLesson,
} from '@/features/learning/learning-api';
import {
  LessonSources,
  LowConfidenceNotice,
  SOURCES_ANCHOR,
} from '@/features/learning/lesson-sources';
import { LessonStepper } from '@/features/learning/lesson-stepper';
import {
  buildSequence,
  clampStep,
  eligibleQuizIds,
  splitSteps,
} from '@/features/learning/lesson-steps';
import {
  BackLink,
  Badge,
  Button,
  buttonClasses,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  InlineError,
  Input,
  Skeleton,
  Textarea,
  cn,
  type BadgeTone,
} from '@/components/ui';
import { errorDetail, errorText, isNotFoundError } from '@/lib/api-client';
import { usePageTitle } from '@/lib/use-page-title';
import { useQueryParam } from '@/lib/url-state';
import { markTodayDone } from '@/lib/today-store';
import { absoluteTime, relativeTime } from '@/lib/format';
import { humanizeCode } from '@/lib/humanize';

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: 'Chưa bắt đầu',
  IN_PROGRESS: 'Đang học',
  COMPLETED: 'Đã hoàn thành',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  NOT_STARTED: 'neutral',
  IN_PROGRESS: 'info',
  COMPLETED: 'success',
};

/** Ràng buộc của `patchLessonSchema` trong `packages/contracts`. */
const TITLE_MIN = 5;

export default function LessonReadPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = use(params);
  const router = useRouter();
  const pomodoro = usePomodoro();
  const lesson = useLesson(courseId, lessonId);
  usePageTitle(lesson.data?.title ?? 'Bài học');
  // Cùng query key với màn khóa học nên thường đã có sẵn trong cache.
  const lessons = useLessons(courseId);
  const startLesson = useStartLesson(courseId, lessonId);
  const patchLesson = usePatchLesson(courseId, lessonId);
  const deleteLesson = useDeleteLesson(courseId);
  // 404 nghĩa là bài chưa có bài tập: không có câu hỏi nhanh.
  const exercise = useExercise(lessonId);
  const [stepParam, setStep] = useQueryParam('step');
  const startMutate = startLesson.mutate;

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveError, setSaveError] = useState<unknown>(null);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [reachedEnd, setReachedEnd] = useState(false);
  const markReachedEnd = useCallback(() => setReachedEnd(true), []);

  useEffect(() => {
    if (reachedEnd) markTodayDone(`lesson:${lessonId}`);
  }, [reachedEnd, lessonId]);

  const titleTooShort = draftTitle.trim().length < TITLE_MIN;

  useEffect(() => {
    if (lesson.data && lesson.data.progress.status === 'NOT_STARTED') {
      startMutate();
    }
  }, [lesson.data?.id, lesson.data?.progress.status, startMutate]);

  // Cùng cách tính với LessonStepper: cần bước cuối cho link Nguồn và bước hiện tại cho thanh dưới.
  const itemCount = useMemo(
    () =>
      buildSequence(
        splitSteps(lesson.data?.contentMd ?? '').length,
        eligibleQuizIds(exercise.data?.questions ?? []),
      ).length,
    [lesson.data?.contentMd, exercise.data],
  );
  const stepIndex = clampStep(stepParam, itemCount);

  /** Vị trí trong khóa + hai bài kề — màn này không được là ngõ cụt (NN/g H1, H3). */
  const position = useMemo(() => {
    const list = lessons.data?.lessons ?? [];
    const index = list.findIndex((l) => l.id === lessonId);
    if (index < 0) return null;
    return {
      index,
      total: list.length,
      prev: index > 0 ? list[index - 1] : undefined,
      next: index < list.length - 1 ? list[index + 1] : undefined,
    };
  }, [lessons.data, lessonId]);

  function startEditing() {
    if (!lesson.data) return;
    setDraftTitle(lesson.data.title);
    setDraftSummary(lesson.data.summary ?? '');
    setDraftContent(lesson.data.contentMd);
    setSaveError(null);
    setEditing(true);
  }

  async function saveEdit() {
    setSaveError(null);
    try {
      await patchLesson.mutateAsync({
        title: draftTitle,
        summary: draftSummary || null,
        contentMd: draftContent,
      });
      setEditing(false);
      setStep('');
    } catch (err) {
      setSaveError(err);
    }
  }

  async function confirmDelete() {
    setDeleteError(null);
    try {
      await deleteLesson.mutateAsync(lessonId);
      router.push(`/courses/${courseId}`);
    } catch (err) {
      setDeleteError(err);
      setConfirmingDelete(false);
    }
  }

  if (lesson.isLoading) {
    return (
      <div className="mx-auto max-w-3xl" aria-busy="true" aria-live="polite">
        <span className="sr-only">Đang tải bài học</span>
        <Skeleton className="mb-6 h-5 w-24" />
        <Skeleton className="mb-3 h-4 w-28" />
        <Skeleton className="mb-3 h-10 w-3/4" />
        <Skeleton className="mb-8 h-5 w-1/2" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    );
  }

  if (isNotFoundError(lesson.error)) {
    return (
      <>
        <h1 className="sr-only">Bài học</h1>
        <BackLink href={`/courses/${courseId}`} label="Về khóa học" />
        <EmptyState
          className="mt-6"
          title="Không tìm thấy bài học"
          description="Bài học này không tồn tại hoặc đã bị xóa."
        />
      </>
    );
  }

  if (lesson.isError || !lesson.data) {
    return (
      <>
        <h1 className="sr-only">Bài học</h1>
        <ErrorState
          title="Không tải được bài học"
          description={errorText(lesson.error, 'Vui lòng thử lại.')}
          detail={errorDetail(lesson.error)}
          onRetry={() => void lesson.refetch()}
        />
      </>
    );
  }

  const data = lesson.data;
  const status = data.progress.status;

  return (
    <div className={cn('mx-auto', editing ? 'max-w-3xl' : 'max-w-6xl')}>
      <article className="min-w-0 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BackLink href={`/courses/${courseId}`} label="Về khóa học" />
            {!editing && (
              <div className="flex items-center gap-1">
                {!confirmingDelete ? (
                  <LessonMenu
                    onPomodoro={
                      pomodoro.stored && !pomodoro.stored.timer.running ? pomodoro.startFocus : undefined
                    }
                    onEdit={startEditing}
                    onDelete={() => setConfirmingDelete(true)}
                  />
                ) : (
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Xác nhận xóa"
                  >
                    <span className="text-sm font-semibold text-fg">Xóa bài học này?</span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void confirmDelete()}
                      loading={deleteLesson.isPending}
                    >
                      {deleteLesson.isPending ? 'Đang xóa…' : 'Xác nhận xóa'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={deleteLesson.isPending}
                    >
                      Huỷ
                    </Button>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* ------------------------------------------------ đầu bài */}
        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-fg-subtle">
              {position ? `Bài ${position.index + 1} / ${position.total}` : 'Bài học'}
            </span>
            <Badge
              tone={STATUS_TONE[status] ?? 'neutral'}
              icon={status === 'COMPLETED' ? 'check' : undefined}
            >
              {STATUS_LABEL[status] ?? humanizeCode(status)}
            </Badge>
          </div>
          <h1 className="mt-2 line-clamp-3 font-display text-[1.75rem] font-semibold leading-[1.15] text-fg sm:text-[2rem]">
            <UserText>{data.title}</UserText>
          </h1>
          {data.summary && !editing && (
            <p
              className={cn(
                'mt-3 text-base leading-relaxed text-fg-subtle sm:text-lg',
                stepIndex > 0 && 'max-md:hidden',
              )}
            >
              <UserText>{data.summary}</UserText>
            </p>
          )}

          <div
            className={cn(
              'mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line py-3 text-sm text-fg-subtle',
              stepIndex > 0 && 'max-md:hidden',
            )}
          >
            {data.estimatedMinutes && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="clock" size={15} />
                Khoảng {data.estimatedMinutes} phút
              </span>
            )}
            {data.progress.bestScore !== null && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="star" size={15} />
                Điểm cao nhất {data.progress.bestScore}
              </span>
            )}
            {data.editedByUserAt && (
              <span
                className="inline-flex items-center gap-1.5"
                title={absoluteTime(data.editedByUserAt)}
              >
                <Icon name="edit" size={15} />
                Đã chỉnh sửa {relativeTime(data.editedByUserAt)}
              </span>
            )}

          </div>
        </header>

        {data.confidence === 'LOW' && !editing && (
          <LowConfidenceNotice
            className="mt-6"
            sourcesHref={
              exercise.isPending ? null : `?step=${Math.max(0, itemCount - 1)}#${SOURCES_ANCHOR}`
            }
          />
        )}

        {Boolean(deleteError) && (
          <InlineError className="mt-4">
            {errorText(deleteError, 'Không xóa được, vui lòng thử lại.')}
          </InlineError>
        )}

        {/* ------------------------------------------------- nội dung */}
        {editing ? (
          <Card className="mt-6 space-y-5">
            <div>
              <Field label="Tiêu đề" htmlFor="edit-title">
                <Input
                  id="edit-title"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  aria-describedby="edit-title-rule"
                  invalid={titleTooShort}
                />
              </Field>
              {/* Quy tắc luôn hiển thị; nút Lưu trỏ vào đây bằng `aria-describedby`. */}
              <p
                id="edit-title-rule"
                className={cn(
                  'mt-1.5 text-xs',
                  titleTooShort ? 'font-semibold text-bad' : 'text-fg-subtle',
                )}
              >
                Tiêu đề cần ít nhất {TITLE_MIN} ký tự.
              </p>
            </div>
            <Field label="Tóm tắt" htmlFor="edit-summary">
              <Input
                id="edit-summary"
                type="text"
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
              />
            </Field>
            <Field label="Nội dung (Markdown)" htmlFor="edit-content">
              <Textarea
                id="edit-content"
                rows={18}
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                className="font-mono text-[0.8125rem]"
              />
            </Field>
            {Boolean(saveError) && (
              <InlineError>{errorText(saveError, 'Không lưu được, vui lòng thử lại.')}</InlineError>
            )}
            <div className="flex justify-end gap-2 border-t border-line pt-5">
              <Button
                variant="ghost"
                onClick={() => setEditing(false)}
                disabled={patchLesson.isPending}
              >
                Huỷ
              </Button>
              <Button
                onClick={() => void saveEdit()}
                loading={patchLesson.isPending}
                disabled={titleTooShort}
                aria-describedby={titleTooShort ? 'edit-title-rule' : undefined}
              >
                {patchLesson.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
              </Button>
            </div>
          </Card>
        ) : exercise.isPending ? (
          // Câu hỏi nhanh chen vào giữa các bước: chờ bài tập xong mới biết bước nào là cuối.
          <Skeleton className="mt-8 h-64 rounded-card" />
        ) : (
          <LessonStepper
            key={lessonId}
            courseId={courseId}
            lessonId={lessonId}
            lessonTitle={data.title}
            contentMd={data.contentMd}
            quizQuestions={exercise.data?.questions ?? []}
            exerciseId={exercise.data?.id ?? null}
            practiceId={exercise.data?.exercises.find((e) => !e.passed)?.id}
            onReachedEnd={markReachedEnd}
            sources={
              data.sourceChunkIds.length > 0 && (
                // Bài LOW mở sẵn: cảnh báo phía trên dẫn xuống đây, người học không phải bấm thêm.
                <LessonSources
                  key={lessonId}
                  courseId={courseId}
                  lessonId={lessonId}
                  sourceChunkIds={data.sourceChunkIds}
                  defaultOpen={data.confidence === 'LOW'}
                />
              )
            }
            navExtras={
              <>
                {/* Chỉ hiện "Bài trước" ở bước đầu (khi chưa có nút "Quay lại" của bước),
                    và "Bài sau" ở bước cuối (khi không còn nút "Tiếp →" của bước) để tránh 2 mũi tên cùng chiều cạnh nhau. */}
                {position?.prev && stepIndex === 0 && (
                  <ButtonLink
                    href={`/courses/${courseId}/lessons/${position.prev.id}`}
                    variant="ghost"
                    size="sm"
                    className="min-w-0 max-w-[45%]"
                    aria-label={`Bài trước: ${position.prev.title}`}
                  >
                    <Icon name="arrow-left" size={16} />
                    <span className="hidden truncate sm:inline">
                      <UserText>{position.prev.title}</UserText>
                    </span>
                  </ButtonLink>
                )}
                {position?.next && stepIndex >= Math.max(0, itemCount - 1) && (
                  <ButtonLink
                    href={`/courses/${courseId}/lessons/${position.next.id}`}
                    variant="ghost"
                    size="sm"
                    className="ml-auto hidden min-w-0 max-w-[14rem] md:inline-flex"
                    aria-label={`Bài sau: ${position.next.title}`}
                  >
                    <span className="truncate">
                      <UserText>{position.next.title}</UserText>
                    </span>
                    <Icon name="arrow-right" size={16} />
                  </ButtonLink>
                )}
              </>
            }
          />
        )}
      </article>
    </div>
  );
}


/** Menu "…" gom Pomodoro, Sửa, Xóa (spec 2026-12-08 mục 4). Escape đóng và trả focus về nút. */
function LessonMenu({
  onPomodoro,
  onEdit,
  onDelete,
}: {
  onPomodoro?: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const item = 'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted';

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        className={buttonClasses({ variant: 'ghost', size: 'sm' })}
        aria-label="Thao tác khác"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div
          ref={panel}
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 w-48 rounded-card border border-line bg-panel p-1 shadow-overlay"
        >
          {onPomodoro && (
            <button type="button" role="menuitem" className={cn(item, 'text-fg')} onClick={pick(onPomodoro)}>
              <Icon name="clock" size={15} />
              Bắt đầu Pomodoro
            </button>
          )}
          <button type="button" role="menuitem" className={cn(item, 'text-fg')} onClick={pick(onEdit)}>
            <Icon name="edit" size={15} />
            Sửa
          </button>
          <button
            type="button"
            role="menuitem"
            className={cn(item, 'text-bad hover:bg-bad-soft')}
            onClick={pick(onDelete)}
          >
            <Icon name="trash" size={15} />
            Xóa
          </button>
        </div>
      )}
    </div>
  );
}
