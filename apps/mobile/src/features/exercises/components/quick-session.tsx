import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { CheckResult, ExerciseRead, SubmissionResult } from '@/contracts';
import { SlideIn } from '@/components/motion';
import { SessionTop } from '@/components/session-top';
import {
  Button,
  EmptyState,
  IconButton,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import { playFeedback } from '@/lib/feedback';
import { useOffline } from '@/features/offline/offline-provider';
import { useTermHints } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { markTodayDone } from '@/lib/today-store';
import { STOP_PRACTICE, useUnsavedGuard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { type Answer, type AnswerState, describeCorrect } from '../answers';
import { useCheckAnswer, useSubmitExercise } from '../exercises-api';
import {
  canCheck,
  currentQuestion,
  isFinished,
  progress,
  recordCheck,
  startQuick,
  submissionAnswers,
  type QuickState,
} from '../quick-queue';
import { isMilestone } from '../verdict';
import { ActionBar } from './action-bar';
import { QuestionStage } from './question-stage';
import { VerdictPanel } from './verdict-panel';
import { tr } from '@/i18n';

const MAX_DURATION_MS = 3_600_000;

export interface QuickSummary {
  bestStreak: number;
  durationMs: number;
}

/**
 * Luyện tập từng câu, chấm ngay (spec web 4.4). Câu sai quay lại cuối hàng một lần. Hết hàng thì nộp
 * một lần bằng lần trả lời đầu tiên của mỗi câu; rời màn giữa chừng thì không nộp gì.
 */
export function QuickSession({
  courseId,
  lessonId,
  data,
  onFinished,
  onMenu,
}: {
  courseId: string;
  lessonId: string;
  data: ExerciseRead;
  /** `result` undefined = bài nộp đang chờ mạng. */
  onFinished: (
    result: SubmissionResult | undefined,
    answers: AnswerState,
    summary: QuickSummary,
  ) => void;
  /** Mở menu ⋯ của màn; `dirty` = đã có câu trả lời, bỏ phiên là mất. */
  onMenu?: (dirty: boolean) => void;
}) {
  const p = usePalette();
  const { kv } = useOffline();
  const concepts = useTermHints(courseId);
  const check = useCheckAnswer(lessonId);
  const [sessionKey] = useState(() => randomUUID());
  const submit = useSubmitExercise(courseId, lessonId, sessionKey);
  const [state, setState] = useState<QuickState>(() => startQuick(data.questions.map((q) => q.id)));
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [verdict, setVerdict] = useState<{ answer: Answer; result: CheckResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const durationMs = useRef(0);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const questionId = currentQuestion(state);
  const question = data.questions.find((q) => q.id === questionId);
  // Thanh tiến độ chạy ngay lúc chấm, không đợi bấm Tiếp.
  const { done, total } = progress(
    verdict ? recordCheck(state, verdict.answer, verdict.result.isCorrect) : state,
  );
  const streak = verdict ? (verdict.result.isCorrect ? state.streak + 1 : 0) : state.streak;

  // Rời giữa chừng là mất cả lượt: hỏi trước khi có câu đã trả lời.
  const dirty = Boolean(verdict) || Object.keys(state.firstAnswers).length > 0;
  useUnsavedGuard(dirty, STOP_PRACTICE);

  async function runCheck() {
    if (check.isPending || !question || !answer || !canCheck(answer, question)) return;
    setError(null);
    try {
      const result = await check.mutateAsync({ exerciseId: data.id, answer });
      const nextStreak = result.isCorrect ? state.streak + 1 : 0;
      setVerdict({ answer, result });
      // Bàn phím còn mở sẽ che mất kết quả.
      Keyboard.dismiss();
      playFeedback(result.isCorrect ? (isMilestone(nextStreak) ? 'streak' : 'correct') : 'wrong');
    } catch (err) {
      setError(errorText(err, tr('Không kiểm tra được, vui lòng thử lại.')));
    }
  }

  async function finish(s: QuickState) {
    setError(null);
    try {
      const res = await submit.mutateAsync({
        exerciseId: data.id,
        answers: submissionAnswers(s),
        durationMs: Math.min(durationMs.current, MAX_DURATION_MS),
      });
      // Nộp (kể cả khi đang chờ mạng) là xong việc "Luyện lại" hôm nay, không cần phải đạt.
      void markTodayDone(kv, `exercise:${data.id}`);
      onFinished(res, s.firstAnswers, { bestStreak: s.bestStreak, durationMs: durationMs.current });
    } catch (err) {
      setError(errorText(err, tr('Nộp bài thất bại, vui lòng thử lại.')));
    }
  }

  function next() {
    if (!verdict) return;
    const s = recordCheck(state, verdict.answer, verdict.result.isCorrect);
    setState(s);
    setAnswer(undefined);
    setVerdict(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (isFinished(s)) {
      durationMs.current = Math.max(1, Date.now() - startedAt);
      void finish(s);
    }
  }

  if (data.questions.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title={tr('Bài tập này chưa có câu hỏi')}
          description={tr('Tạo lại bài học để có bài tập.')}
        />
      </Screen>
    );
  }
  const top = (
    <SessionTop
      progress={{ done, total, label: tr('Đã làm {0} trên {1} câu', done, total) }}
      combo={streak}
    >
      {onMenu && <IconButton icon="more" label={tr('Thêm')} onPress={() => onMenu(dirty)} />}
    </SessionTop>
  );
  if (!question) {
    return (
      <View style={{ flex: 1, backgroundColor: p.app }}>
        {top}
        <Screen width="reading">
          {error ? (
            <View style={{ gap: space.md }}>
              <InlineError>{error}</InlineError>
              <Button label={tr('Thử lại')} onPress={() => void finish(state)} />
            </View>
          ) : (
            <LoadingState rows={2} height={120} label={tr('Đang nộp bài')} />
          )}
        </Screen>
      </View>
    );
  }

  const correctText =
    verdict && !verdict.result.isCorrect
      ? describeCorrect(question, verdict.result.correctAnswer)
      : null;

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      {top}
      <Screen ref={scrollRef} width="reading">
        {/* Đã kiểm tra thì khoá đáp án: lần trả lời được ghi là lần vừa chấm. */}
        <View
          pointerEvents={verdict ? 'none' : 'auto'}
          accessibilityState={{ disabled: Boolean(verdict) }}
        >
          <SlideIn key={state.checked} x={48}>
            <QuestionStage
              streak={streak}
              verdict={verdict?.result}
              index={data.questions.indexOf(question) + 1}
              question={question}
              value={answer}
              concepts={concepts}
              onChange={(a) => {
                // Đổi lúc đang chấm hoặc đã chấm (chữ đọc chính tả tới muộn): màn hiện một đằng, điểm một nẻo.
                if (check.isPending || verdict) return;
                setAnswer(a);
                setError(null);
              }}
            />
          </SlideIn>
        </View>
        {error && (
          <View style={{ gap: space.sm }}>
            <InlineError>{error}</InlineError>
            <Button
              label={tr('Thử lại')}
              variant="secondary"
              size="sm"
              onPress={() => void runCheck()}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        )}
      </Screen>

      <ActionBar tone={verdict ? (verdict.result.isCorrect ? 'ok' : 'bad') : undefined}>
        <View style={styles.panel}>
          {verdict && (
            <VerdictPanel
              lessonId={lessonId}
              question={question}
              correct={verdict.result.isCorrect}
              turn={state.checked}
              streak={streak}
              correctText={correctText}
              explanation={verdict.result.explanation}
            />
          )}
          {verdict?.result.source && (
            <View style={[styles.source, { backgroundColor: p.panel }]}>
              <Txt variant="caption" tone="subtle">
                {verdict.result.source.page !== null
                  ? tr('Nguồn · trang {0}', verdict.result.source.page)
                  : tr('Nguồn')}
              </Txt>
              <Txt variant="small" numberOfLines={3}>
                {verdict.result.source.quote.replace(/^#+\s*/gm, '')}
              </Txt>
            </View>
          )}
          {verdict ? (
            <Button
              label={verdict.result.isCorrect ? tr('Tiếp') : tr('Hiểu rồi')}
              variant={verdict.result.isCorrect ? 'ok' : 'bad'}
              size="lg"
              fullWidth
              onPress={next}
            />
          ) : (
            <Button
              label={tr('Kiểm tra')}
              size="lg"
              fullWidth
              loading={check.isPending}
              disabled={!canCheck(answer, question)}
              onPress={() => void runCheck()}
            />
          )}
        </View>
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: space.md },
  source: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 8,
    gap: 2,
  },
});
