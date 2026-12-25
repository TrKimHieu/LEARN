import { router } from 'expo-router';
import { forwardRef, useEffect, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { ExerciseRead } from '@/contracts';
import type { LocalSubmission } from '@/lib/offline/local-grade';
import { Confetti } from '@/components/celebrate';
import { Mascot } from '@/components/mascot';
import { SessionTop } from '@/components/session-top';
import { PopIn } from '@/components/ui/pop-in';
import { playFeedback } from '@/lib/feedback';
import { CourseDonePopup } from '@/features/courses/components/course-done-popup';
import { useCoursePath } from '@/features/learning/path/path-api';
import { summaryMascot, unitMasteredFor } from '../summary-mascot';
import { Badge, Button, Card, Icon, Notice, Screen, Txt } from '@/components/ui';
import { SaveSheet, type SaveTarget } from '@/features/study/components/save-sheet';
import { findBookmark, useBookmarks } from '@/features/study/study-api';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { type AnswerState, describeCorrect, describeGiven, nextUnpassedExercise } from '../answers';
import { questionTypeOf } from '../question-types/registry';
import { ActionBar } from './action-bar';
import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import type { FeedbackItem } from '@/features/feedback/feedback-policy';
import { tr } from '@/i18n';

/** Cùng bộ câu hỏi với màn luyện tập của web (`practiceFeedbackItems`). */
function practiceFeedbackItems(lessonId: string): FeedbackItem[] {
  return [
    { topic: 'LESSON', subjectId: lessonId, question: 'QUALITY', label: tr('Nội dung bài học') },
    {
      topic: 'LESSON',
      subjectId: lessonId,
      question: 'UNDERSTANDING',
      label: tr('Bạn đã nắm được bài chưa?'),
    },
    {
      topic: 'PRACTICE',
      subjectId: lessonId,
      question: 'QUALITY',
      label: tr('Bài kiểm tra có sát nội dung?'),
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
    /** Có khi bài vừa đạt là bài cuối cùng của khoá: hiện thông báo hoàn tất, đóng thì gọi. */
    onCourseDone?: () => void;
    onRetry: () => void;
    onOpenExercise: (id: string) => void;
    /** Phiên chấm từng câu: một dòng tóm tắt, ví dụ "Chuỗi đúng dài nhất 4 · 3 phút". */
    summary?: string;
    /** Có thì hỏi ý kiến về bài học sau khi nộp. */
    lessonId?: string;
    /** Có (cùng `lessonId`) thì mascot ăn mừng khi bài này làm cả chương thành thạo. */
    courseId?: string;
    /** Header của màn đang ẩn (sau phiên luyện từng câu): tự vẽ nút thoát. */
    ownHeader?: boolean;
  }
>(function ResultView(
  {
    data,
    result,
    answers,
    nextLesson,
    onCourseDone,
    onRetry,
    onOpenExercise,
    summary,
    lessonId,
    courseId,
    ownHeader,
  },
  ref,
) {
  const p = usePalette();
  const saved = useBookmarks().data?.bookmarks;
  const [saving, setSaving] = useState<SaveTarget | null>(null);
  const byQuestion = new Map(result.results.map((r) => [r.questionId, r]));
  const correctCount = result.results.filter((r) => r.isCorrect).length;
  const nextExercise = nextUnpassedExercise(data);
  const opensNextLesson =
    result.passed && !nextExercise && result.lessonCompleted && Boolean(nextLesson);
  const hasNext = (result.passed && Boolean(nextExercise)) || opensNextLesson;
  // Lộ trình được làm mới sau khi nộp (invalidate ['courses']) — đọc `mastered` của chương chứa bài này.
  const path = useCoursePath(courseId && lessonId ? courseId : null);
  const mascot = summaryMascot(
    result.passed,
    lessonId ? unitMasteredFor(path.data, lessonId) : false,
  );

  // Chỉ bắn khi qua bài, một lần mỗi lượt nộp (như `celebrateSuccess()` của web).
  const [fire, setFire] = useState(0);
  useEffect(() => {
    if (!result.passed) return;
    setFire((n) => n + 1);
    playFeedback('finish');
  }, [result.passed, result.attemptNo]);

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      {ownHeader && <SessionTop />}
      <Screen ref={ref}>
        {/* Spec G6: `proud` khi qua bài, `celebrate` khi cả chương vừa thành thạo. */}
        <Card
          emphasis={result.passed ? 'strong' : 'dashed'}
          style={[
            styles.resultCard,
            result.passed && { backgroundColor: p.okSoft, borderColor: p.okLine },
          ]}
        >
          <PopIn>
            <Mascot state={mascot} size={96} />
          </PopIn>
          <View style={styles.center}>
            <Badge
              label={`${result.passed ? tr('Đạt') : tr('Chưa đạt')}${result.pending ? '' : ` · ${tr('Lần {0}', result.attemptNo)}`}`}
              icon={result.passed ? 'check' : 'alert'}
            />
          </View>
          <PopIn delay={250} style={styles.scoreRow}>
            <Txt
              variant="display"
              accessibilityLabel={tr('{0} trên {1} điểm', result.score, result.maxScore)}
              style={{ fontSize: 40, lineHeight: 46, fontVariant: ['tabular-nums'] }}
            >
              {result.score}
              <Txt variant="heading" tone="subtle">
                {tr('/ {0} điểm', result.maxScore)}
              </Txt>
            </Txt>
          </PopIn>
          <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
            {result.passed
              ? tr('Đúng {0}/{1} câu', correctCount, data.questions.length)
              : tr(
                  'Đúng {0}/{1} câu. Cần {2} điểm để qua.',
                  correctCount,
                  data.questions.length,
                  data.passScore,
                )}
          </Txt>
          {result.pending && <Notice icon="clock">{tr('Bài nộp đang chờ mạng')}</Notice>}
          {summary && (
            <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
              {summary}
            </Txt>
          )}
          {result.passed && result.lessonCompleted ? (
            <View style={styles.inline}>
              <Icon name="book-check" size={16} color={p.ok} />
              <Txt variant="smallStrong">{tr('Bạn đã hoàn thành cả bài học.')}</Txt>
            </View>
          ) : (
            result.passed &&
            nextExercise && (
              <Txt variant="small" tone="subtle">
                {tr('Còn bài tập chưa đạt. Đạt hết để hoàn thành bài học.')}
              </Txt>
            )
          )}
        </Card>

        <Txt variant="heading">{tr('Xem lại từng câu')}</Txt>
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
                  {tr('Câu {0}. {1}', i + 1, q.prompt)}
                </Txt>
                <Badge
                  label={isCorrect ? tr('Đúng') : tr('Sai')}
                  icon={isCorrect ? 'check' : 'x'}
                  tone={isCorrect ? 'success' : 'strong'}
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
                        {tr('Bạn trả lời:')}
                      </Txt>
                      {givenText}
                    </Txt>
                  )}
                  {!isCorrect && correctText && (
                    <Txt variant="small">
                      <Txt variant="small" tone="subtle">
                        {tr('Đáp án đúng:')}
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
                  label={
                    findBookmark(saved, lessonId, q.id) ? tr('Đã lưu câu này') : tr('Lưu câu này')
                  }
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
          <FeedbackPrompt title={tr('Bài này thế nào?')} items={practiceFeedbackItems(lessonId)} />
        )}
      </Screen>

      <ActionBar>
        {/* Còn bước tiếp thì hai nút là đủ: nút quay lại đã có trên đầu màn. */}
        {!hasNext && (
          <Button
            label={tr('Về bài học')}
            variant={result.passed ? 'primary' : 'secondary'}
            onPress={() =>
              courseId && lessonId
                ? router.dismissTo(routes.lesson(courseId, lessonId))
                : router.back()
            }
            style={{ flex: 1 }}
          />
        )}
        <Button
          label={tr('Làm lại')}
          variant={result.passed ? 'secondary' : 'primary'}
          onPress={onRetry}
          style={{ flex: 1 }}
        />
        {result.passed && nextExercise && (
          <Button
            label={tr('Bài tập tiếp')}
            style={{ flex: 1 }}
            onPress={() => onOpenExercise(nextExercise.id)}
          />
        )}
        {opensNextLesson && nextLesson && (
          <Button
            label={tr('Bài học tiếp')}
            accessibilityLabel={tr('Bài học tiếp theo: {0}', nextLesson.title)}
            style={{ flex: 1 }}
            onPress={nextLesson.open}
          />
        )}
      </ActionBar>
      <Confetti fire={fire} />
      {result.passed && onCourseDone && courseId && (
        <CourseDonePopup courseId={courseId} onClose={onCourseDone} />
      )}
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
