import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { ExerciseRead, SubmissionResult } from '@/contracts';
import { Button, Icon, InlineError, Notice, ProgressBar, Screen, Txt } from '@/components/ui';
import { useTermHints } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { useIsOnline } from '@/lib/offline/network';
import { STOP_PRACTICE, useUnsavedGuard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import type { Answer, AnswerState } from '../answers';
import { useOffline } from '@/features/offline/offline-provider';
import { markTodayDone } from '@/lib/today-store';
import { useGradesOffline, useSubmitExercise } from '../exercises-api';
import { canCheck } from '../quick-queue';
import { ActionBar } from './action-bar';
import { ExercisePicker } from './exercise-picker';
import { QuestionCard } from './question-card';
import { type NextLesson, ResultView } from './result-view';
import { tr } from '@/i18n';

function haptic(kind: Haptics.NotificationFeedbackType) {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(kind).catch(() => undefined);
}

/**
 * Một phiên làm bài: trả lời → nộp → xem kết quả → làm lại. Đổi bài tập phải mount phiên mới
 * (`key={data.id}`) để câu trả lời của bài trước không sót lại.
 */
export function ExerciseSession({
  courseId,
  lessonId,
  data,
  nextLesson,
  onCourseDone,
  onOpenExercise,
}: {
  courseId: string;
  lessonId: string;
  data: ExerciseRead;
  nextLesson?: NextLesson;
  onCourseDone?: () => void;
  onOpenExercise: (id: string) => void;
}) {
  const p = usePalette();
  const concepts = useTermHints(courseId);
  const submit = useSubmitExercise(courseId, lessonId);
  const { kv, pendingCount } = useOffline();
  const online = useIsOnline();
  const gradesOffline = useGradesOffline(courseId);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const questionY = useRef(new Map<string, number>());
  const listY = useRef(0);
  const startedAt = useRef(Date.now());
  const [answers, setAnswers] = useState<AnswerState>({});
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [missingId, setMissingId] = useState<string | null>(null);
  /** Lượt nộp đã vào hàng chờ vì mất mạng; app tự gửi khi có mạng lại. */
  const [queued, setQueued] = useState(false);

  useUnsavedGuard(!result && !queued && Object.keys(answers).length > 0, STOP_PRACTICE);

  const isAnswered = (q: ExerciseRead['questions'][number]) => canCheck(answers[q.id], q);

  function setAnswer(a: Answer) {
    // Bài đang nộp hoặc đã xếp hàng: sửa nữa cũng không vào bài đã nộp.
    if (submit.isPending || queued) return;
    setSubmitError(null);
    setAnswers((prev) => ({ ...prev, [a.questionId]: a }));
    setMissingId((cur) => (cur === a.questionId ? null : cur));
  }

  function scrollTop() {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  async function handleSubmit() {
    setSubmitError(null);
    if (!data.questions.every(isAnswered)) {
      // Đưa người học tới đúng câu còn thiếu và đánh dấu tại chỗ.
      const at = data.questions.findIndex((q) => !isAnswered(q));
      const first = data.questions[at];
      setSubmitError(tr('Câu {0} chưa được trả lời. Trả lời hết rồi mới nộp được.', at + 1));
      if (first) {
        setMissingId(first.id);
        const y = listY.current + (questionY.current.get(first.id) ?? 0);
        scrollRef.current?.scrollTo({ y: Math.max(0, y - space.lg), animated: true });
      }
      haptic(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setMissingId(null);
    try {
      const res = await submit.mutateAsync({
        answers: Object.values(answers),
        exerciseId: data.id,
        durationMs: Math.min(3_600_000, Math.max(1, Date.now() - startedAt.current)),
      });
      // Nộp (kể cả khi đang chờ mạng) là xong việc "Luyện lại" hôm nay, không cần phải đạt.
      void markTodayDone(kv, `exercise:${data.id}`);
      if (!res) {
        setQueued(true);
        haptic(Haptics.NotificationFeedbackType.Success);
        return;
      }
      setResult(res);
      // Đạt thì màn kết quả tự rung và phát tiếng ăn mừng.
      if (!res.passed) haptic(Haptics.NotificationFeedbackType.Warning);
      scrollTop();
    } catch (err) {
      setSubmitError(errorText(err, tr('Nộp bài thất bại, vui lòng thử lại.')));
    }
  }

  function retry() {
    setAnswers({});
    setResult(null);
    setSubmitError(null);
    startedAt.current = Date.now();
    scrollTop();
  }

  if (result) {
    return (
      <ResultView
        courseId={courseId}
        ref={scrollRef}
        data={data}
        result={result}
        answers={answers}
        nextLesson={nextLesson}
        onCourseDone={onCourseDone}
        onRetry={retry}
        onOpenExercise={onOpenExercise}
        lessonId={lessonId}
      />
    );
  }

  const answered = data.questions.filter(isAnswered).length;
  const total = data.questions.length;
  const position = data.exercises.findIndex((e) => e.id === data.id);

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen ref={scrollRef}>
        <ExercisePicker data={data} onOpen={onOpenExercise} />

        <View style={{ gap: space.sm }}>
          <Txt variant="small" tone="subtle">
            {data.exercises.length > 1 && position >= 0
              ? tr('Bài tập {0}/{1}', position + 1, data.exercises.length)
              : tr('Bài tập')}
            {` · ${tr('{0} câu, cần {1} điểm để qua', total, data.passScore)}`}
          </Txt>
          <Txt variant="display" accessibilityRole="header">
            {data.title ?? tr('Bài tập')}
          </Txt>
          {data.instruction && (
            <Txt variant="body" tone="subtle">
              {data.instruction}
            </Txt>
          )}
          {data.bestSubmission && (
            <View style={styles.inline}>
              <Icon name="trophy" size={14} color={p.fgSubtle} />
              <Txt variant="small" tone="subtle">
                {tr(
                  'Điểm cao nhất trước đó: {0}/{1} (lần {2})',
                  data.bestSubmission.score,
                  data.bestSubmission.maxScore,
                  data.bestSubmission.attemptNo,
                )}
              </Txt>
            </View>
          )}
        </View>

        <View style={{ gap: space.md }} onLayout={(e) => (listY.current = e.nativeEvent.layout.y)}>
          {data.questions.map((q, i) => (
            <View key={q.id} onLayout={(e) => questionY.current.set(q.id, e.nativeEvent.layout.y)}>
              <QuestionCard
                index={i + 1}
                question={q}
                value={answers[q.id]}
                onChange={setAnswer}
                concepts={concepts}
                missing={missingId === q.id}
              />
            </View>
          ))}
        </View>

        {submitError && <InlineError>{submitError}</InlineError>}
        {queued && (
          <Notice icon="check">
            {pendingCount > 0
              ? tr('Đã lưu bài làm. App sẽ tự nộp khi có mạng; xem điểm ở tab Tiến độ sau đó.')
              : tr('Đã gửi bài làm. Xem điểm ở tab Tiến độ.')}
          </Notice>
        )}
      </Screen>

      <ActionBar>
        <View style={{ flex: 1, gap: 6 }}>
          <Txt variant="caption" tone="subtle">
            {answered < total
              ? tr('Đã trả lời {0}/{1}, còn {2} câu', answered, total, total - answered)
              : tr('Đã trả lời hết, sẵn sàng nộp')}
          </Txt>
          <ProgressBar
            value={answered}
            max={total}
            label={tr('Đã trả lời {0} trên {1} câu', answered, total)}
          />
        </View>
        {/* Mất mạng vẫn nộp được: lượt nộp vào hàng chờ với Idempotency-Key (LEARN_backend#7). */}
        <Button
          label={
            queued
              ? pendingCount > 0
                ? tr('Đã lưu, chờ mạng')
                : tr('Đã gửi')
              : submit.isPending
                ? tr('Đang nộp…')
                : online || gradesOffline
                  ? tr('Nộp bài')
                  : tr('Lưu để nộp sau')
          }
          loading={submit.isPending}
          disabled={queued}
          onPress={() => void handleSubmit()}
        />
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
