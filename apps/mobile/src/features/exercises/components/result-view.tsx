import { router } from 'expo-router';
import { forwardRef, useEffect, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ExerciseRead } from '@/contracts';
import type { LocalSubmission } from '@/lib/offline/local-grade';
import { Confetti } from '@/components/celebrate';
import { Mascot } from '@/components/mascot';
import { useCoursePath } from '@/features/learning/path/path-api';
import { summaryMascot, unitMasteredFor } from '../summary-mascot';
import {
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  Notice,
  ProgressRing,
  Screen,
  Txt,
} from '@/components/ui';
import { SaveSheet, type SaveTarget } from '@/features/study/components/save-sheet';
import { findBookmark, useBookmarks } from '@/features/study/study-api';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { type AnswerState, describeCorrect, describeGiven, nextUnpassedExercise } from '../answers';
import { questionTypeOf } from '../question-types/registry';
import { ActionBar } from './action-bar';
import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import type { FeedbackItem } from '@/features/feedback/feedback-policy';

/** Cùng bộ câu hỏi với màn luyện tập của web (`practiceFeedbackItems`). */
function practiceFeedbackItems(lessonId: string): FeedbackItem[] {
  return [
    { topic: 'LESSON', subjectId: lessonId, question: 'QUALITY', label: 'Nội dung bài học' },
    {
      topic: 'LESSON',
      subjectId: lessonId,
      question: 'UNDERSTANDING',
      label: 'Bạn đã nắm được bài chưa?',
    },
    {
      topic: 'PRACTICE',
      subjectId: lessonId,
      question: 'QUALITY',
      label: 'Bài kiểm tra có sát nội dung?',
    },
  ];
}

export interface NextLesson {
  title: string;
  open: () => void;
}

export const ResultView = forwardRef<
  ScrollViewInstance,
  {
    data: ExerciseRead;
    result: LocalSubmission;
    answers: AnswerState;
    /** Bài học kế tiếp trong khoá — màn quyết định cách điều hướng. */
    nextLesson?: NextLesson;
    onRetry: () => void;
    onOpenExercise: (id: string) => void;
    /** Phiên chấm từng câu: một dòng tóm tắt, ví dụ "Chuỗi đúng dài nhất 4 · 3 phút". */
    summary?: string;
    /** Có thì hỏi ý kiến về bài học sau khi nộp. */
    lessonId?: string;
    /** Có (cùng `lessonId`) thì mascot ăn mừng khi bài này làm cả chương thành thạo. */
    courseId?: string;
  }
>(function ResultView(
  { data, result, answers, nextLesson, onRetry, onOpenExercise, summary, lessonId, courseId },
  ref,
) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const saved = useBookmarks().data?.bookmarks;
  const [saving, setSaving] = useState<SaveTarget | null>(null);
  const byQuestion = new Map(result.results.map((r) => [r.questionId, r]));
  const correctCount = result.results.filter((r) => r.isCorrect).length;
  const nextExercise = nextUnpassedExercise(data);
  // Lộ trình được làm mới sau khi nộp (invalidate ['courses']) — đọc `mastered` của chương chứa bài này.
  const path = useCoursePath(courseId && lessonId ? courseId : null);
  const mascot = summaryMascot(
    result.passed,
    lessonId ? unitMasteredFor(path.data, lessonId) : false,
  );

  // Chỉ bắn khi qua bài, một lần mỗi lượt nộp (như `celebrateSuccess()` của web).
  const [fire, setFire] = useState(0);
  useEffect(() => {
    if (result.passed) setFire((n) => n + 1);
  }, [result.passed, result.attemptNo]);

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen ref={ref} bottomSpace={110 + insets.bottom}>
        {/* Spec G6: `proud` khi qua bài, `celebrate` khi cả chương vừa thành thạo. */}
        <Card emphasis={result.passed ? 'strong' : 'dashed'} style={styles.resultCard}>
          <Mascot state={mascot} size={96} />
          <View style={styles.center}>
            <Badge
              label={`${result.passed ? 'Đạt' : 'Chưa đạt'}${result.pending ? '' : ` · Lần ${result.attemptNo}`}`}
              icon={result.passed ? 'check' : 'alert'}
            />
          </View>
          <View style={styles.scoreRow}>
            <ProgressRing
              value={result.score}
              max={Math.max(result.maxScore, 1)}
              size={72}
              stroke={7}
              label={`Đạt ${result.score} trên ${result.maxScore} điểm`}
            />
            <Txt
              variant="display"
              style={{ fontSize: 40, lineHeight: 46, fontVariant: ['tabular-nums'] }}
            >
              {result.score}
              <Txt variant="heading" tone="subtle">
                {' '}
                / {result.maxScore} điểm
              </Txt>
            </Txt>
          </View>
          <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
            {result.passed
              ? `Bạn đã hoàn thành bài tập, đúng ${correctCount}/${data.questions.length} câu.`
              : `Cần ${data.passScore} điểm để qua`}
          </Txt>
          {!!result.xpEarned && (
            <View style={styles.center}>
              <Badge label={`+${result.xpEarned} XP`} icon="bolt" tone="success" />
            </View>
          )}
          {result.pending && <Notice icon="clock">Bài nộp đang chờ mạng</Notice>}
          {summary && (
            <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
              {summary}
            </Txt>
          )}
          {result.lessonCompleted ? (
            <View style={styles.inline}>
              <Icon name="book-check" size={16} color={p.ok} />
              <Txt variant="smallStrong">Bạn đã hoàn thành cả bài học.</Txt>
            </View>
          ) : (
            result.passed &&
            nextExercise && (
              <Txt variant="small" tone="subtle">
                Còn bài tập chưa đạt. Đạt hết để hoàn thành bài học.
              </Txt>
            )
          )}
        </Card>

        <Txt variant="heading">Xem lại từng câu</Txt>
        {data.questions.map((q, i) => {
          const r = byQuestion.get(q.id);
          const isCorrect = r?.isCorrect ?? false;
          const given = answers[q.id];
          const { Review } = questionTypeOf(q.type);
          const correctText = r ? describeCorrect(q, r.correctAnswer) : null;
          const givenText = describeGiven(q, given);
          return (
            <Card key={q.id} emphasis={isCorrect ? 'none' : 'strong'} style={{ gap: space.md }}>
              <View style={styles.reviewHead}>
                <Txt variant="bodyStrong" style={{ flex: 1 }}>
                  Câu {i + 1}. {q.prompt}
                </Txt>
                <Badge
                  label={isCorrect ? 'Đúng' : 'Sai'}
                  icon={isCorrect ? 'check' : 'x'}
                  tone={isCorrect ? 'neutral' : 'strong'}
                />
              </View>

              {Review ? (
                <Review
                  question={q}
                  given={given}
                  correct={r?.correctAnswer}
                  isCorrect={isCorrect}
                />
              ) : (
                <View style={{ gap: 4 }}>
                  {givenText && (
                    <Txt variant="small">
                      <Txt variant="small" tone="subtle">
                        Bạn trả lời:{' '}
                      </Txt>
                      {givenText}
                    </Txt>
                  )}
                  {!isCorrect && correctText && (
                    <Txt variant="small">
                      <Txt variant="small" tone="subtle">
                        Đáp án đúng:{' '}
                      </Txt>
                      <Txt variant="smallStrong">{correctText}</Txt>
                    </Txt>
                  )}
                </View>
              )}

              {r?.explanation && (
                <Notice>
                  <Txt variant="small" tone="muted">
                    {r.explanation}
                  </Txt>
                </Notice>
              )}
              {lessonId && (
                <Button
                  label={findBookmark(saved, lessonId, q.id) ? 'Đã lưu câu này' : 'Lưu câu này'}
                  icon="bookmark"
                  variant="ghost"
                  size="sm"
                  onPress={() => setSaving({ lessonId, questionId: q.id })}
                  style={{ alignSelf: 'flex-start' }}
                />
              )}
            </Card>
          );
        })}
        {lessonId && (
          <FeedbackPrompt title="Bài này thế nào?" items={practiceFeedbackItems(lessonId)} />
        )}
      </Screen>

      <ActionBar>
        <IconButton icon="arrow-left" label="Về bài học" onPress={() => router.back()} size={48} />
        <Button
          label="Làm lại"
          icon="retry"
          variant={result.passed ? 'secondary' : 'primary'}
          onPress={onRetry}
          style={result.passed && (nextExercise || nextLesson) ? undefined : { flex: 1 }}
        />
        {result.passed && nextExercise && (
          <Button
            label="Bài tập tiếp"
            iconRight="arrow-right"
            style={{ flex: 1 }}
            onPress={() => onOpenExercise(nextExercise.id)}
          />
        )}
        {result.passed && !nextExercise && result.lessonCompleted && nextLesson && (
          <Button
            label="Bài học tiếp"
            iconRight="arrow-right"
            accessibilityLabel={`Bài học tiếp theo: ${nextLesson.title}`}
            style={{ flex: 1 }}
            onPress={nextLesson.open}
          />
        )}
      </ActionBar>
      <Confetti fire={fire} />
      <SaveSheet target={saving} onClose={() => setSaving(null)} />
    </View>
  );
});

const styles = StyleSheet.create({
  center: { alignSelf: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultCard: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  reviewHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
});
