import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { router, type Href } from 'expo-router';
import { finishAction } from '../review-chain';
import { useEffect, useState } from 'react';
import { useOffline } from '@/features/offline/offline-provider';
import { markTodayDone } from '@/lib/today-store';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReviewGrade, ReviewQueueItem } from '@/contracts';
import {
  Button,
  EmptyState,
  FlipCard,
  InlineError,
  ProgressBar,
  Screen,
  Txt,
} from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { itemId, useSubmitReview } from '../reviews-api';
import { SwipeCard } from '@/features/flashcards/components/swipe-card';
import { GRADES } from '@/features/flashcards/review-session';

/**
 * Phiên ôn: chụp danh sách thẻ lúc mở (cache `['reviews','queue']` co lại sau mỗi lượt chấm, phiên
 * không được nhảy theo). Mỗi thẻ: lật → chấm Chưa thuộc / Thuộc (bấm hoặc vuốt) → thẻ kế.
 */
export function ReviewSession({
  items: cards,
  next = null,
}: {
  items: ReviewQueueItem[];
  next?: Href | null;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const submit = useSubmitReview();
  const [deck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { kv } = useOffline();
  const finished = deck.length > 0 && index >= deck.length;
  useEffect(() => {
    if (finished) void markTodayDone(kv, 'review');
  }, [finished, kv]);

  if (deck.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title="Chưa có thẻ cần ôn"
          description="Làm bài tập trong khoá học, các câu đã làm sẽ quay lại đúng lúc cần ôn."
          action={finishAction(next, { label: 'Về trang Học', onPress: () => router.push('/') })}
        />
      </Screen>
    );
  }

  if (index >= deck.length) {
    return (
      <Screen width="reading">
        <FeedbackPrompt
          title="Ôn thẻ thế nào?"
          items={[
            {
              topic: 'FLASHCARD_REVIEW',
              question: 'USEFULNESS',
              label: 'Ôn thẻ kiểu này có giúp bạn nhớ không?',
            },
          ]}
        />
        <EmptyState
          title="Xong lượt ôn hôm nay"
          description={`Bạn đã ôn ${deck.length} thẻ. Thẻ tiếp theo sẽ tới đúng lúc.`}
          action={finishAction(next, { label: 'Về Ôn tập', onPress: () => router.back() })}
        />
      </Screen>
    );
  }

  const card = deck[index]!;

  async function grade(g: ReviewGrade) {
    setError(null);
    try {
      await submit.mutateAsync({ kind: card.kind, id: itemId(card), grade: g });
      setFlipped(false);
      setIndex((i) => i + 1);
    } catch (err) {
      setError(errorText(err, 'Không lưu được lượt chấm, vui lòng thử lại.'));
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen width="reading" bottomSpace={130 + insets.bottom}>
        <Txt variant="small" tone="subtle">
          {card.kind === 'question' ? `${card.courseTitle} · ${card.lessonTitle}` : card.deckTitle}
        </Txt>
        {/* Đã xem đáp án một lần thì mở khoá nút chấm (cả khi lật bằng TalkBack/VoiceOver). */}
        <SwipeCard
          enabled={flipped && !submit.isPending}
          onSwipe={(g) => void grade(g)}
          resetKey={`${index}:${error ?? ''}`}
        >
          <FlipCard
            cardId={itemId(card)}
            prompt={card.kind === 'question' ? card.prompt : card.front}
            answer={answerOf(card)}
            onFlip={(revealed) => revealed && setFlipped(true)}
          />
        </SwipeCard>
        {flipped && (
          <Txt variant="caption" tone="subtle">
            Vuốt phải: Thuộc · Vuốt trái: Chưa thuộc
          </Txt>
        )}
        {error && <InlineError>{error}</InlineError>}
      </Screen>

      <ActionBar>
        <View style={styles.bar}>
          <View style={{ gap: 6 }}>
            <Txt variant="caption" tone="subtle">
              {`${index + 1}/${deck.length}`}
            </Txt>
            <ProgressBar
              value={index}
              max={deck.length}
              label={`Đã ôn ${index} trên ${deck.length} thẻ`}
            />
          </View>
          {flipped && (
            <View style={styles.grades}>
              {GRADES.map((g) => (
                <Button
                  key={g.grade}
                  label={g.label}
                  icon={g.grade === 'GOOD' ? 'check' : 'x'}
                  variant={g.grade === 'GOOD' ? 'primary' : 'secondary'}
                  disabled={submit.isPending}
                  onPress={() => void grade(g.grade)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          )}
        </View>
      </ActionBar>
    </View>
  );
}

function answerOf(card: ReviewQueueItem): string {
  if (card.kind === 'flashcard') return card.back;
  return card.explanation ? `${card.answerText}\n\n${card.explanation}` : card.answerText;
}

const styles = StyleSheet.create({
  bar: { flex: 1, gap: space.sm },
  grades: { flexDirection: 'row', gap: space.sm },
});
