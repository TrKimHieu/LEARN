import { randomUUID } from 'expo-crypto';
import { router, type Href } from 'expo-router';
import { finishAction } from '../review-chain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MistakeItem, PracticeMistakeResult } from '@/contracts';
import { Mascot } from '@/components/mascot';
import {
  Badge,
  Button,
  EmptyState,
  Icon,
  InlineError,
  ProgressBar,
  Screen,
  Txt,
} from '@/components/ui';
import { type Answer, describeCorrect } from '@/features/exercises/answers';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { QuestionCard } from '@/features/exercises/components/question-card';
import { canCheck } from '@/features/exercises/quick-queue';
import { useTermHints } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { mistakeSummary } from '../mistake-logic';
import { usePracticeMistake } from '../mistakes-api';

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
  const insets = useSafeAreaInsets();
  const practice = usePracticeMistake();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | undefined>();
  const [verdict, setVerdict] = useState<PracticeMistakeResult | null>(null);
  const [key, setKey] = useState(() => randomUUID());
  const [done, setDone] = useState<PracticeMistakeResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const item = items[index];
  const concepts = useTermHints(item?.courseId);
  if (!item) {
    return (
      <Screen width="reading">
        <EmptyState
          title={items.length === 0 ? 'Không còn lỗi sai nào' : 'Xong phiên luyện lỗi sai'}
          description={mistakeSummary(done)}
          action={finishAction(nextStep, { label: 'Về Ôn tập', onPress: () => router.back() })}
        />
      </Screen>
    );
  }

  async function check() {
    if (practice.isPending || !answer || !canCheck(answer)) return;
    setError(null);
    try {
      // Cùng `key` khi bấm lại sau lỗi mạng: server phát lại kết quả, không đếm hai lần.
      setVerdict(
        await practice.mutateAsync({ questionId: item!.question.id, key, body: { answer } }),
      );
    } catch (err) {
      setError(errorText(err, 'Không kiểm tra được, vui lòng thử lại.'));
    }
  }

  function next() {
    if (!verdict) return;
    setDone((d) => [...d, verdict]);
    setIndex((i) => i + 1);
    setAnswer(undefined);
    setVerdict(null);
    setKey(randomUUID());
  }

  const correctText =
    verdict && !verdict.isCorrect ? describeCorrect(item.question, verdict.correctAnswer) : null;

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen width="reading" bottomSpace={260 + insets.bottom}>
        <ProgressBar
          value={index}
          max={items.length}
          label={`Câu ${index + 1} trên ${items.length}`}
        />
        <Txt variant="caption" tone="subtle">
          {`${item.courseTitle} · ${item.lessonTitle} · sai ${item.wrongCount} lần`}
        </Txt>
        <View
          pointerEvents={verdict ? 'none' : 'auto'}
          accessibilityState={{ disabled: Boolean(verdict) }}
        >
          <QuestionCard
            index={index + 1}
            question={item.question}
            value={answer}
            missing={false}
            concepts={concepts}
            onChange={(a) => {
              setAnswer(a);
              // Đáp án đổi sau lỗi mạng là lượt mới: khoá cũ gắn với đáp án cũ.
              if (error) setKey(randomUUID());
              setError(null);
            }}
          />
        </View>
        {error && <InlineError>{error}</InlineError>}
      </Screen>
      <ActionBar tone={verdict ? (verdict.isCorrect ? 'ok' : 'bad') : undefined}>
        <View style={styles.panel}>
          {verdict && (
            <View style={styles.row} accessibilityLiveRegion="polite">
              <Mascot state={verdict.isCorrect ? 'happy' : 'confused'} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.row}>
                  <Icon
                    name={verdict.isCorrect ? 'check' : 'x'}
                    size={18}
                    color={verdict.isCorrect ? p.ok : p.bad}
                  />
                  <Txt variant="bodyStrong" style={{ color: verdict.isCorrect ? p.ok : p.bad }}>
                    {verdict.isCorrect ? 'Chính xác!' : 'Chưa đúng'}
                  </Txt>
                  {verdict.resolved && <Badge label="Đã xong" icon="check" />}
                </View>
                {correctText && (
                  <Txt variant="smallStrong" numberOfLines={3}>{`Đáp án: ${correctText}`}</Txt>
                )}
                {verdict.explanation && (
                  <Txt variant="caption" tone="muted" numberOfLines={3}>
                    {verdict.explanation}
                  </Txt>
                )}
              </View>
            </View>
          )}
          {verdict ? (
            <Button
              label={verdict.isCorrect ? 'Tiếp' : 'Hiểu rồi'}
              size="lg"
              fullWidth
              onPress={next}
            />
          ) : (
            <Button
              label="Kiểm tra"
              size="lg"
              fullWidth
              loading={practice.isPending}
              disabled={!canCheck(answer)}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
