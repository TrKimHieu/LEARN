'use client';

import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { LessonSources } from '@/features/learning/lesson-sources';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  BackLink,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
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

  // Chụp danh sách thẻ một lần khi dữ liệu về lần đầu; từ đó phiên tự đi.
  useEffect(() => {
    if (due.data && session === null) setSession(startSession(due.data.cards));
  }, [due.data, session]);

  const finished = session !== null && isFinished(session) && session.reviewed > 0;
  useEffect(() => {
    if (finished) markTodayDone('review');
  }, [finished]);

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
        <Card className="mx-auto max-w-xl">
          <h1 className="font-display text-2xl font-semibold">Xong {summary.total} mục</h1>
          <dl className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-control border border-ok-line bg-ok-soft p-3">
              <dt className="text-xs font-semibold text-fg-muted">Nhớ tốt</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">{summary.good}</dd>
            </div>
            <div className="rounded-control border border-bad-line bg-bad-soft p-3">
              <dt className="text-xs font-semibold text-fg-muted">Cần ôn lại</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">{summary.again}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-fg-muted">
            {remaining > 0 ? `Còn ${remaining} mục đến hạn.` : summary.nextLabel}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {remaining > 0 ? (
              <Button className="max-md:h-11" loading={due.isFetching} onClick={() => void restart()}>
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

  function send(pending: PendingGrade) {
    submit.mutate(
      {
        cardId: pending.cardId,
        kind: pending.kind,
        grade: pending.grade,
        reviewedAt: pending.reviewedAt,
        key: pending.key,
      },
      { onSuccess: () => setSession((s) => (s ? confirmPending(s) : s)) },
    );
  }

  function onGrade(grade: Grade) {
    const next = choose(session!, grade, new Date(), () => crypto.randomUUID());
    setSession(next);
    if (next.pending && next.pending !== session!.pending) send(next.pending);
  }

  return (
    <>
      <ReviewKeys onReveal={() => setSession((s) => (s ? reveal(s) : s))} onGrade={onGrade} revealed={session.revealed} />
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

      <Card className="mx-auto flex max-w-2xl flex-col gap-6">
        {card.context && (
          <p className="-mb-4 truncate text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            <UserText>{card.context}</UserText>
          </p>
        )}
        <p className="min-h-24 whitespace-pre-wrap text-xl font-medium leading-relaxed">
          <UserText full>{card.front}</UserText>
        </p>

        {session.revealed ? (
          <>
            <p className="whitespace-pre-wrap border-t border-line pt-5 text-lg leading-relaxed text-fg-muted">
              <UserText full>{card.back}</UserText>
            </p>
            {/* Chỉ sau khi lật: đoạn tài liệu chứa đáp án (spec mục 6, cách nhanh: nguồn của cả bài). */}
            {card.kind === 'question' && card.courseId && card.lessonId && (
              <LessonSources key={card.id} courseId={card.courseId} lessonId={card.lessonId} className="-mt-2" />
            )}
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {GRADES.map(({ grade, label }, i) => {
                const hint = gradeHint(card.sm, grade);
                return (
                  <Button
                    key={grade}
                    variant={grade === 'GOOD' || session.pending?.grade === grade ? 'primary' : 'secondary'}
                    className={cn('h-auto min-h-11 flex-col gap-0 py-1.5', GRADE_TONE[grade])}
                    disabled={session.pending !== null && session.pending.grade !== grade}
                    loading={submit.isPending && session.pending?.grade === grade}
                    onClick={() => onGrade(grade)}
                    aria-keyshortcuts={String(i + 1)}
                  >
                    <span>{label}</span>
                    {hint && <span className="text-xs font-normal opacity-80">{hint}</span>}
                  </Button>
                );
              })}
            </div>
            {submit.isError && session.pending && (
              <div className="flex flex-wrap items-center gap-3">
                <InlineError className="flex-1">
                  {errorText(submit.error, 'Chưa gửi được Mức nhớ, vui lòng thử lại.')}
                </InlineError>
                <Button variant="secondary" onClick={() => send(session.pending!)}>
                  Thử lại
                </Button>
              </div>
            )}
          </>
        ) : (
          <Button
            className="h-11 self-start"
            onClick={() => setSession((s) => (s ? reveal(s) : s))}
            aria-keyshortcuts="Space"
          >
            Lật thẻ
          </Button>
        )}
      </Card>
    </>
  );
}

/** Màu theo mức (spec mục 6): Tốt là nút chính; màu không phải tín hiệu duy nhất, có chữ và khoảng ngày. */
const GRADE_TONE: Record<Grade, string> = {
  AGAIN: 'border-bad-line text-bad',
  HARD: 'border-warn-line text-warn',
  GOOD: '',
  EASY: 'border-ok-line text-ok',
};

/** Space lật thẻ, 1–4 chấm Quên/Khó/Tốt/Dễ. Bỏ qua khi đang gõ trong ô nhập. */
function ReviewKeys({
  revealed,
  onReveal,
  onGrade,
}: {
  revealed: boolean;
  onReveal: () => void;
  onGrade: (g: Grade) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest('input, textarea, select, [contenteditable]')) return;
      if (!revealed && e.key === ' ') {
        e.preventDefault();
        onReveal();
        return;
      }
      const g = revealed ? GRADES[Number(e.key) - 1] : undefined;
      if (g) onGrade(g.grade);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [revealed, onReveal, onGrade]);
  return null;
}
