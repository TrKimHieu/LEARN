import { randomUUID } from 'expo-crypto';
import { router, type Href } from 'expo-router';
import { finishAction } from '../review-chain';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import type { MistakeItem, PracticeMistakeResult } from '@/contracts';
import { SlideIn } from '@/components/motion';
import { SessionTop } from '@/components/session-top';
import { SessionDone } from '@/components/session-done';
import { Badge, Button, EmptyState, InlineError, Screen, Txt } from '@/components/ui';
import { type Answer, describeCorrect } from '@/features/exercises/answers';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { QuestionStage } from '@/features/exercises/components/question-stage';
import { VerdictPanel } from '@/features/exercises/components/verdict-panel';
import { isMilestone } from '@/features/exercises/verdict';
import { playFeedback } from '@/lib/feedback';
import { canCheck } from '@/features/exercises/quick-queue';
import { useTermHints } from '@/features/study/study-api';
import { errorText, isNotFound } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { mistakeSummary } from '../mistake-logic';
import { usePracticeMistake } from '../mistakes-api';
import { tr } from '@/i18n';

/**
 * Luyện kho lỗi sai (G4, spec G6 "Ôn tập"): từng câu một, chấm ngay. Câu khép khi server báo `resolved`
 * (đúng 2 lần liên tiếp) — app không tự đếm. Danh sách cố định lúc mở phiên.
 */
export function MistakesSession({
  items,
  next: nextStep = null,
}: {
  items: readonly MistakeItem[];
  /** Phần kế tiếp của "Ôn ngay" (`?then=`), nếu có. */
  next?: Href | null;
}) {
  const p = usePalette();
  const practice = usePracticeMistake();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [verdict, setVerdict] = useState<PracticeMistakeResult | null>(null);
  const [key, setKey] = useState(() => randomUUID());
  const [done, setDone] = useState<PracticeMistakeResult[]>([]);
  const [streak, setStreak] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const item = items[index];
  const concepts = useTermHints(item?.courseId);
  if (!item && items.length > 0) {
    return (
      <SessionDone
        title={tr('Xong phiên luyện lỗi sai')}
        description={mistakeSummary(done)}
        action={finishAction(nextStep, { label: tr('Về Ôn tập'), onPress: () => router.back() })}
      />
    );
  }
  if (!item) {
    return (
      <Screen width="reading">
        <EmptyState
          title={tr('Không còn lỗi sai nào')}
          description={mistakeSummary(done)}
          action={finishAction(nextStep, { label: tr('Về Ôn tập'), onPress: () => router.back() })}
        />
      </Screen>
    );
  }

  async function check() {
    if (practice.isPending || !answer || !canCheck(answer, item!.question)) return;
    setError(null);
    try {
      // Cùng `key` khi bấm lại sau lỗi mạng: server phát lại kết quả, không đếm hai lần.
      const res = await practice.mutateAsync({
        questionId: item!.question.id,
        key,
        body: { answer },
      });
      const run = res.isCorrect ? streak + 1 : 0;
      setStreak(run);
      setVerdict(res);
      Keyboard.dismiss();
      playFeedback(res.isCorrect ? (isMilestone(run) ? 'streak' : 'correct') : 'wrong');
    } catch (err) {
      // Câu đã rời kho lỗi sai (bài bị tạo lại, luyện xong ở máy khác): gửi lại cũng vậy.
      if (isNotFound(err)) advance();
      else setError(errorText(err, tr('Không kiểm tra được, vui lòng thử lại.')));
    }
  }

  function next() {
    if (!verdict) return;
    setDone((d) => [...d, verdict]);
    advance();
  }

  function advance() {
    setIndex((i) => i + 1);
    setAnswer(undefined);
    setVerdict(null);
    setKey(randomUUID());
  }

  const correctText =
    verdict && !verdict.isCorrect ? describeCorrect(item.question, verdict.correctAnswer) : null;

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <SessionTop
        progress={{
          done: index + (verdict ? 1 : 0),
          total: items.length,
          label: tr('Đã ôn {0} trên {1} câu', index + (verdict ? 1 : 0), items.length),
        }}
        position={`${index + 1}/${items.length}`}
        combo={streak}
      />
      <Screen width="reading">
        <Txt variant="caption" tone="subtle">
          {tr('{0} · {1} · sai {2} lần', item.courseTitle, item.lessonTitle, item.wrongCount)}
        </Txt>
        <View
          pointerEvents={verdict ? 'none' : 'auto'}
          accessibilityState={{ disabled: Boolean(verdict) }}
        >
          <SlideIn key={index} x={48}>
            <QuestionStage
              streak={streak}
              verdict={verdict ?? undefined}
              index={index + 1}
              question={item.question}
              value={answer}
              concepts={concepts}
              onChange={(a) => {
                if (practice.isPending || verdict) return;
                setAnswer(a);
                // Đáp án đổi sau lỗi mạng là lượt mới: khoá cũ gắn với đáp án cũ.
                if (error) setKey(randomUUID());
                setError(null);
              }}
            />
          </SlideIn>
        </View>
        {error && <InlineError>{error}</InlineError>}
      </Screen>
      <ActionBar tone={verdict ? (verdict.isCorrect ? 'ok' : 'bad') : undefined}>
        <View style={styles.panel}>
          {verdict && (
            <VerdictPanel
              lessonId={item.lessonId}
              question={item.question}
              correct={verdict.isCorrect}
              turn={index}
              streak={streak}
              correctText={correctText}
              explanation={verdict.explanation}
              badge={verdict.resolved && <Badge label={tr('Đã xong')} icon="check" />}
            />
          )}
          {verdict ? (
            <Button
              label={verdict.isCorrect ? tr('Tiếp') : tr('Hiểu rồi')}
              variant={verdict.isCorrect ? 'ok' : 'bad'}
              size="lg"
              fullWidth
              onPress={next}
            />
          ) : (
            <Button
              label={tr('Kiểm tra')}
              size="lg"
              fullWidth
              loading={practice.isPending}
              disabled={!canCheck(answer, item.question)}
              onPress={() => void check()}
            />
          )}
        </View>
      </ActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: space.sm },
});
