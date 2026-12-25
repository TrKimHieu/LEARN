import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import type { CheckResult } from '@/contracts';
import { Button, IconButton, InlineError, Screen } from '@/components/ui';
import { type Answer, type Question, describeCorrect } from '@/features/exercises/answers';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { QuestionStage } from '@/features/exercises/components/question-stage';
import { VerdictPanel } from '@/features/exercises/components/verdict-panel';
import { useCheckAnswer } from '@/features/exercises/exercises-api';
import { canCheck } from '@/features/exercises/quick-queue';
import { errorText } from '@/lib/api-client';
import { playFeedback, warmSounds } from '@/lib/feedback';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Câu hỏi nhanh xen giữa các bước bài học (spec web 4.3). Chấm qua API, không ghi điểm, không ảnh hưởng
 * điểm cao nhất. Đáp án chỉ hiện sau khi người học đã trả lời.
 */
export function QuickQuestion({
  lessonId,
  exerciseId,
  question,
  header,
  onBack,
  onDone,
}: {
  lessonId: string;
  exerciseId: string;
  question: Question;
  /** Phần đầu màn bài học (thanh tiến độ), cuộn cùng câu hỏi. */
  header?: React.ReactNode;
  onBack: () => void;
  onDone: () => void;
}) {
  const check = useCheckAnswer(lessonId);
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [result, setResult] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(warmSounds, []);

  async function run() {
    if (!answer || !canCheck(answer, question) || check.isPending) return;
    setError(null);
    try {
      const res = await check.mutateAsync({ exerciseId, answer });
      setResult(res);
      Keyboard.dismiss();
      playFeedback(res.isCorrect ? 'correct' : 'wrong');
    } catch (err) {
      setError(errorText(err, tr('Không kiểm tra được, vui lòng thử lại.')));
    }
  }

  const correctText =
    result && !result.isCorrect ? describeCorrect(question, result.correctAnswer) : null;

  return (
    <View style={{ flex: 1 }}>
      <Screen width="reading">
        {header}
        <View
          pointerEvents={result ? 'none' : 'auto'}
          accessibilityState={{ disabled: Boolean(result) }}
        >
          <QuestionStage
            verdict={result ?? undefined}
            index={1}
            question={question}
            value={answer}
            onChange={(a) => {
              if (!check.isPending && !result) setAnswer(a);
            }}
          />
        </View>
        {error && <InlineError>{error}</InlineError>}
      </Screen>
      <ActionBar tone={result ? (result.isCorrect ? 'ok' : 'bad') : undefined}>
        {result ? (
          <View style={styles.panel}>
            <VerdictPanel
              lessonId={lessonId}
              question={question}
              correct={result.isCorrect}
              correctText={correctText}
              explanation={result.explanation}
            />
            <Button
              label={tr('Tiếp')}
              variant={result.isCorrect ? 'ok' : 'bad'}
              size="lg"
              fullWidth
              onPress={onDone}
            />
          </View>
        ) : (
          <>
            <IconButton icon="arrow-left" label={tr('Bước trước')} onPress={onBack} />
            <Button label={tr('Bỏ qua')} variant="ghost" onPress={onDone} />
            <Button
              label={tr('Kiểm tra')}
              size="lg"
              loading={check.isPending}
              disabled={!canCheck(answer, question)}
              onPress={() => void run()}
              style={{ flex: 1 }}
            />
          </>
        )}
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: space.sm },
});
