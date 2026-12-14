'use client';

import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { LessonSources } from '@/features/learning/lesson-sources';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  InlineError,
  ProgressBar,
  Skeleton,
  UserText,
  cn,
} from '@/components/ui';
import { absoluteTime } from '@/lib/format';
import { errorDetail, errorText } from '@/lib/api-client';
import { usePageTitle } from '@/lib/use-page-title';
import { markTodayDone } from '@/lib/today-store';
import { useDecks, useDueCards, useReviewQueue, useSubmitReview } from './flashcards-api';
import { summarize } from './review-summary';
import { SwipeCard, type SwipeSide } from './swipe-card';
import {
  GRADES,
  choose,
  confirmPending,
  currentCard,
  gradeHint,
  onlyCourse,
  queueBreakdown,
  isFinished,
  progressLabel,
  reveal,
  startSession,
  toSessionCard,
  undoLast,
  type Grade,
  type PendingGrade,
  type SessionCard,
  type SessionState,
} from './review-session';

interface SessionSource {
  cards: SessionCard[];
  dueCount: number;
  nextDueAt: string | null;
}

/** Phiên ôn một bộ (`deckId`) hoặc Ôn hôm nay gom mọi bộ (`deckId = null`). */
/** Giữ lượt chấm bao lâu trước khi gửi, để kịp hoàn tác. */
const UNDO_MS = 5000;

export function ReviewView({ deckId }: { deckId: string | null }) {
  usePageTitle(deckId ? 'Ôn tập' : 'Ôn hôm nay');
  const home = deckId ? `/decks/${deckId}` : '/decks';
  const homeLabel = deckId ? 'Bộ thẻ' : 'Thẻ';
  const exitLabel = deckId ? 'Về bộ thẻ' : 'Về Thẻ';
  // Ôn một bộ: thẻ của bộ đó. "Ôn hôm nay": hàng đợi chung flashcard + câu hỏi (server trộn).
  const deckDue = useDueCards(deckId, deckId !== null);
  const queue = useReviewQueue(deckId === null);
  const query = deckId ? deckDue : queue;
  // `/review?course=<id>` (nút "Ôn N thẻ" trên lộ trình): chỉ mục của khoá đó.
  const course = useSearchParams().get('course');
  const decks = useDecks();
  const deckCourse = useMemo(
    () => new Map((decks.data?.decks ?? []).map((d) => [d.id, d.courseId])),
    [decks.data],
  );
  const fromQueue = (q: NonNullable<typeof queue.data>): SessionSource => ({
    cards: onlyCourse(q.items.map(toSessionCard), course, deckCourse),
    dueCount: q.dueCount,
    nextDueAt: q.nextDueAt,
  });
  const source: SessionSource | undefined = deckId
    ? deckDue.data
    : queue.data && (!course || decks.data)
      ? fromQueue(queue.data)
      : undefined;
  const due = { ...query, data: source, refetch: refetchSource };
  const submit = useSubmitReview();
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [fling, setFling] = useState<SwipeSide | null>(null);
  /** Lượt chấm đang giữ chờ hoàn tác; hết UNDO_MS mới gửi lên máy chủ. */
  const held = useRef<{ pending: PendingGrade; timer: number } | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  /** Lượt gửi lỗi, gửi lại được (cùng key nên không chấm hai lần). */
  const [failed, setFailed] = useState<PendingGrade[]>([]);

  // Chụp danh sách thẻ một lần khi dữ liệu về lần đầu; từ đó phiên tự đi.
  useEffect(() => {
    if (due.data && session === null) setSession(startSession(due.data.cards));
  }, [due.data, session]);

  const finished = session !== null && isFinished(session) && session.reviewed > 0;
  useEffect(() => {
    if (finished) markTodayDone('review');
  }, [finished]);

  function send(pending: PendingGrade) {
    submit.mutate(
      {
        cardId: pending.cardId,
        kind: pending.kind,
        grade: pending.grade,
        reviewedAt: pending.reviewedAt,
        key: pending.key,
      },
      {
        onSuccess: () => setFailed((f) => f.filter((p) => p.key !== pending.key)),
        onError: () =>
          setFailed((f) => (f.some((p) => p.key === pending.key) ? f : [...f, pending])),
      },
    );
  }

  /** Gửi ngay lượt đang giữ (khi chấm thẻ kế, khi xong phiên, khi rời màn). */
  function flush() {
    const h = held.current;
    if (!h) return;
    window.clearTimeout(h.timer);
    held.current = null;
    setCanUndo(false);
    send(h.pending);
  }

  function onGrade(grade: Grade) {
    if (!session) return;
    // Vuốt được cả khi chưa lật: coi như đã xem.
    const next = choose(reveal(session), grade, new Date(), () => crypto.randomUUID());
    if (!next.pending) return;
    flush();
    const pending = next.pending;
    setSession(confirmPending(next));
    held.current = { pending, timer: window.setTimeout(flush, UNDO_MS) };
    setCanUndo(true);
  }

  function undo() {
    const h = held.current;
    if (!h) return;
    window.clearTimeout(h.timer);
    held.current = null;
    setCanUndo(false);
    setSession((s) => (s ? undoLast(s) : s));
  }

  // Xong phiên thì gửi luôn, để lịch "lần ôn tới" đúng; rời màn cũng gửi.
  useEffect(() => {
    if (session && isFinished(session)) flush();
  });
  useEffect(() => () => flush(), []);

  // "Ôn tiếp" chờ danh sách mới về rồi mới dựng phiên, để thẻ vừa chấm không quay lại.
  async function refetchSource(): Promise<{ data: SessionSource | undefined }> {
    if (deckId) return { data: (await deckDue.refetch()).data };
    const fresh = (await queue.refetch()).data;
    return { data: fresh && fromQueue(fresh) };
  }

  async function restart() {
    const fresh = await refetchSource();
    if (fresh.data) setSession(startSession(fresh.data.cards));
  }

  const back = <BackLink href={home} label={homeLabel} className="mb-6" />;

  if (due.isError) {
    return (
      <>
        {back}
        <ErrorState
          title="Không tải được thẻ cần ôn"
          description={errorText(due.error, 'Vui lòng thử lại.')}
          detail={errorDetail(due.error)}
          onRetry={() => void due.refetch()}
        />
      </>
    );
  }
  if (due.isLoading || !due.data || !session) {
    return (
      <>
        {back}
        <Skeleton className="h-64 rounded-card" aria-busy="true" />
      </>
    );
  }

  const data = due.data;

  if (data.cards.length === 0) {
    return (
      <>
        {back}
        <EmptyState
          title="Chưa có thẻ đến hạn"
          description={
            data.nextDueAt ? `Thẻ kế tiếp đến hạn lúc ${absoluteTime(data.nextDueAt)}.` : undefined
          }
          action={{
            label: exitLabel,
            onClick: () => router.push(home),
          }}
        />
      </>
    );
  }

  const failedBanner = failed.length > 0 && (
    <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center gap-3">
      <InlineError className="flex-1">
        {errorText(submit.error, `Chưa lưu được ${failed.length} lượt chấm.`)}
      </InlineError>
      <Button variant="secondary" loading={submit.isPending} onClick={() => failed.forEach(send)}>
        Thử lại
      </Button>
    </div>
  );

  if (isFinished(session)) {
    const remaining = course ? 0 : Math.max(0, data.dueCount - session.reviewed);
    const summary = summarize(session.grades, data.nextDueAt, new Date());
    return (
      <>
        {back}
        <FeedbackPrompt
          when={session.reviewed > 0}
          title="Ôn thẻ thế nào?"
          items={[
            {
              topic: 'FLASHCARD_REVIEW',
              question: 'USEFULNESS',
              label: 'Ôn thẻ kiểu này có giúp bạn nhớ không?',
            },
          ]}
        />
        {failedBanner}
        <Card className="mx-auto max-w-xl">
          <h1 className="font-display text-2xl font-semibold">Xong {summary.total} mục</h1>
          <dl className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-control border border-ok-line bg-ok-soft p-3">
              <dt className="text-xs font-semibold text-fg-muted">Thuộc</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">{summary.good}</dd>
            </div>
            <div className="rounded-control border border-bad-line bg-bad-soft p-3">
              <dt className="text-xs font-semibold text-fg-muted">Chưa thuộc</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">{summary.again}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-fg-muted">
            {remaining > 0 ? `Còn ${remaining} mục đến hạn.` : summary.nextLabel}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {remaining > 0 ? (
              <Button
                className="max-md:h-11"
                loading={due.isFetching}
                onClick={() => void restart()}
              >
                Ôn tiếp
              </Button>
            ) : (
              <ButtonLink href="/dashboard" className="max-md:h-11">
                Học tiếp
              </ButtonLink>
            )}
            <ButtonLink href={home} variant="secondary" className="max-md:h-11">
              {exitLabel}
            </ButtonLink>
          </div>
        </Card>
      </>
    );
  }

  const card = currentCard(session)!;

  const flip = () => setSession((s) => (s ? { ...s, revealed: !s.revealed } : s));

  return (
    <>
      <ReviewKeys onUndo={undo} onFlip={flip} onPick={setFling} />
      {back}
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold tabular-nums text-fg-muted">
          {progressLabel(session)}
          <span className="font-normal text-fg-subtle"> · {queueBreakdown(session.cards)}</span>
        </span>
        <ProgressBar
          size="xs"
          value={session.index}
          max={session.cards.length}
          label={`Đã ôn ${session.index} trên ${session.cards.length} mục`}
          className="flex-1"
        />
      </div>

      <ReviewTally grades={session.grades} />
      <div className="overflow-x-clip py-2">
        <SwipeCard
          key={card.id}
          flipped={session.revealed}
          onFlip={flip}
          fling={fling}
          onSwipe={(side) => {
            setFling(null);
            onGrade(side === 'left' ? 'AGAIN' : 'GOOD');
          }}
          header={
            card.context ? (
              <span className="mb-2 block truncate text-xs font-semibold uppercase tracking-wide text-fg-subtle">
                <UserText>{card.context}</UserText>
              </span>
            ) : null
          }
          front={<UserText full>{card.front}</UserText>}
          back={<UserText full>{card.back}</UserText>}
        />
      </div>

      <div className="mx-auto mt-5 grid max-w-xl grid-cols-2 gap-3">
        {GRADES.map(({ grade, label }) => {
          const hint = gradeHint(card.sm, grade);
          const left = grade === 'AGAIN';
          return (
            <Button
              key={grade}
              variant="secondary"
              className={cn(
                'h-auto min-h-12 flex-col gap-0 py-2',
                left
                  ? 'border-bad-line text-bad hover:bg-bad-soft'
                  : 'border-ok-line text-ok hover:bg-ok-soft',
              )}
              onClick={() => setFling(left ? 'left' : 'right')}
              aria-keyshortcuts={left ? 'ArrowLeft' : 'ArrowRight'}
            >
              <span className="flex items-center gap-1.5 font-semibold">
                {left && <Icon name="arrow-left" size={16} />}
                {label}
                {!left && <Icon name="arrow-right" size={16} />}
              </span>
              {hint && <span className="text-xs font-normal opacity-80">Ôn lại sau {hint}</span>}
            </Button>
          );
        })}
      </div>
      <p className="mx-auto mt-2 hidden max-w-xl text-center text-xs text-fg-subtle md:block">
        Space lật thẻ · ← chưa thuộc · → thuộc · Z hoàn tác
      </p>

      {failedBanner}

      {canUndo && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex w-fit items-center gap-3 rounded-full bg-block-ink px-4 py-2 text-sm text-white shadow-overlay md:bottom-6"
        >
          Đã chấm thẻ vừa rồi
          <button
            type="button"
            onClick={undo}
            aria-keyshortcuts="Z"
            className="inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-amber underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <Icon name="retry" size={14} />
            Hoàn tác
          </button>
        </div>
      )}

      {/* Sau khi lật: đoạn tài liệu chứa đáp án của câu bài tập. */}
      {session.revealed && card.kind === 'question' && card.courseId && card.lessonId && (
        <div className="mx-auto max-w-xl">
          <LessonSources
            key={card.id}
            courseId={card.courseId}
            lessonId={card.lessonId}
            sourceChunkIds={[]}
            className="mt-6"
          />
        </div>
      )}
    </>
  );
}

/** Space lật thẻ, ←/→ (hoặc 1/2) chọn chưa thuộc/thuộc. Bỏ qua khi đang gõ trong ô nhập. */
function ReviewKeys({
  onFlip,
  onPick,
  onUndo,
}: {
  onFlip: () => void;
  onPick: (side: SwipeSide) => void;
  onUndo: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        t?.closest('input, textarea, select, [contenteditable]')
      )
        return;
      if (e.key === ' ') {
        e.preventDefault();
        onFlip();
      } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') onUndo();
      else if (e.key === 'ArrowLeft' || e.key === '1') onPick('left');
      else if (e.key === 'ArrowRight' || e.key === '2') onPick('right');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onFlip, onPick, onUndo]);
  return null;
}

/** Bộ đếm trong phiên: trái chưa thuộc (đỏ), phải thuộc (xanh), cùng phía với hướng vuốt. */
function ReviewTally({ grades }: { grades: readonly Grade[] }) {
  const again = grades.filter((g) => g === 'AGAIN').length;
  const known = grades.length - again;
  return (
    <div className="mx-auto mb-3 flex max-w-xl items-center justify-between text-sm font-semibold tabular-nums">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-bad-line bg-bad-soft px-3 py-1 text-bad">
        <Icon name="arrow-left" size={14} />
        Chưa thuộc {again}
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-ok-line bg-ok-soft px-3 py-1 text-ok">
        Thuộc {known}
        <Icon name="arrow-right" size={14} />
      </span>
    </div>
  );
}
