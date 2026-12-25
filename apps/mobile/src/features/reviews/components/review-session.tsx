import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { router, type Href } from 'expo-router';
import { finishAction } from '../review-chain';
import { useEffect, useRef, useState } from 'react';
import { useOffline } from '@/features/offline/offline-provider';
import { markTodayDone } from '@/lib/today-store';
import { StyleSheet, View } from 'react-native';
import type { ReviewGrade, ReviewQueueItem } from '@/contracts';
import {
  Button,
  EmptyState,
  FlipCard,
  type FlipHandle,
  InlineError,
  Screen,
  Txt,
} from '@/components/ui';
import { playFeedback } from '@/lib/feedback';
import { SessionDone } from '@/components/session-done';
import { errorText, isNotFound } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { SessionTop } from '@/components/session-top';
import { itemId, useSubmitReview } from '../reviews-api';
import { SwipeCard } from '@/features/flashcards/components/swipe-card';
import { GRADES } from '@/features/flashcards/review-session';
import { tr } from '@/i18n';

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
  const submit = useSubmitReview();
  const [deck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flipCard = useRef<FlipHandle>(null);
  const { kv } = useOffline();
  const finished = deck.length > 0 && index >= deck.length;
  useEffect(() => {
    if (finished) void markTodayDone(kv, 'review');
  }, [finished, kv]);

  if (deck.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title={tr('Chưa có thẻ cần ôn')}
          description={tr(
            'Làm bài tập trong khoá học, các câu đã làm sẽ quay lại đúng lúc cần ôn.',
          )}
          action={finishAction(next, {
            label: tr('Về trang Học'),
            onPress: () => router.push('/'),
          })}
        />
      </Screen>
    );
  }

  if (index >= deck.length) {
    return (
      <SessionDone
        title={tr('Xong lượt ôn hôm nay')}
        description={tr('Bạn đã ôn {0} thẻ.', reviewed)}
        action={finishAction(next, { label: tr('Về Ôn tập'), onPress: () => router.back() })}
      >
        <FeedbackPrompt
          title={tr('Ôn thẻ thế nào?')}
          items={[
            {
              topic: 'FLASHCARD_REVIEW',
              question: 'USEFULNESS',
              label: tr('Ôn thẻ kiểu này có giúp bạn nhớ không?'),
            },
          ]}
        />
      </SessionDone>
    );
  }

  const card = deck[index]!;

  async function grade(g: ReviewGrade) {
    setError(null);
    playFeedback(g === 'GOOD' ? 'correct' : 'select');
    try {
      await submit.mutateAsync({ kind: card.kind, id: itemId(card), grade: g });
      setReviewed((n) => n + 1);
    } catch (err) {
      // Thẻ đã bị xoá ở nơi khác: gửi lại cũng vậy, sang thẻ kế.
      if (!isNotFound(err)) {
        setError(errorText(err, tr('Không lưu được lượt chấm, vui lòng thử lại.')));
        return;
      }
    }
    setFlipped(false);
    setIndex((i) => i + 1);
  }

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <SessionTop
        progress={{
          done: index,
          total: deck.length,
          label: tr('Đã ôn {0} trên {1} thẻ', index, deck.length),
        }}
        position={`${index + 1}/${deck.length}`}
      />
      <Screen width="reading">
        <Txt variant="small" tone="subtle">
          {card.kind === 'question' ? `${card.courseTitle} · ${card.lessonTitle}` : card.deckTitle}
        </Txt>
        {/* Đã xem đáp án một lần thì mở khoá nút chấm (cả khi lật bằng TalkBack/VoiceOver). */}
        <SwipeCard
          enabled={flipped && !submit.isPending}
          onSwipe={(g) => void grade(g)}
          cardKey={index}
          resetKey={`${index}:${error ?? ''}`}
        >
          <FlipCard
            ref={flipCard}
            cardId={itemId(card)}
            prompt={card.kind === 'question' ? card.prompt : card.front}
            answer={answerOf(card)}
            onFlip={(revealed) => revealed && setFlipped(true)}
          />
        </SwipeCard>
        {error && <InlineError>{error}</InlineError>}
      </Screen>

      <ActionBar>
        {flipped ? (
          <View style={styles.grades}>
            {GRADES.map((g) => (
              <Button
                key={g.grade}
                size="lg"
                label={g.label}
                icon={g.grade === 'GOOD' ? 'check' : 'x'}
                variant={g.grade === 'GOOD' ? 'primary' : 'secondary'}
                disabled={submit.isPending}
                onPress={() => void grade(g.grade)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        ) : (
          <Button
            label={tr('Lật thẻ xem đáp án')}
            size="lg"
            style={{ flex: 1 }}
            onPress={() => flipCard.current?.flip()}
          />
        )}
      </ActionBar>
    </View>
  );
}

function answerOf(card: ReviewQueueItem): string {
  if (card.kind === 'flashcard') return card.back;
  return card.explanation ? `${card.answerText}\n\n${card.explanation}` : card.answerText;
}

const styles = StyleSheet.create({
  grades: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
