import { randomUUID } from 'expo-crypto';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useOffline } from '@/features/offline/offline-provider';
import { markTodayDone } from '@/lib/today-store';
import { StyleSheet, View } from 'react-native';
import type { DueFlashcardsResponse } from '@/contracts';
import {
  Button,
  EmptyState,
  FlipCard,
  type FlipHandle,
  IconButton,
  InlineError,
  Screen,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { errorText, isNotFound } from '@/lib/api-client';
import { playFeedback } from '@/lib/feedback';
import { SessionDone } from '@/components/session-done';
import { relativeTime } from '@/lib/format';
import { finishAction } from '@/features/reviews/review-chain';
import { SessionTop } from '@/components/session-top';
import { useSpeak } from '@/lib/speech';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useCheckCardAnswer, useSubmitCardReview } from '../flashcards-api';
import { useHandsFree, type HandsFreePhase } from '../use-hands-free';
import { SpokenAnswer } from './spoken-answer';
import { SwipeCard } from './swipe-card';
import {
  choose,
  confirmPending,
  currentCard,
  GRADES,
  isFinished,
  reveal,
  skipPending,
  startSession,
  type Grade,
} from '../review-session';
import { tr } from '@/i18n';

const PHASE_TEXT: Record<HandsFreePhase, string> = {
  reading: tr('Đang đọc…'),
  listening: tr('Đang nghe…'),
  checking: tr('Đang so đáp án…'),
};

/**
 * Phiên ôn thẻ tự tạo (W1). Chụp danh sách lúc mở. Lượt chấm chờ xác nhận giữ nguyên key và giờ chấm,
 * nên bấm lại sau lỗi mạng chỉ ghi một lần; mất mạng hẳn thì vào outbox và đi tiếp.
 */
export function CardReviewSession({
  data,
  next = null,
}: {
  data: DueFlashcardsResponse;
  next?: Href | null;
}) {
  const p = usePalette();
  const submit = useSubmitCardReview();
  const [s, setS] = useState(() => startSession(data.cards));
  const speech = useSpeak();
  const stopSpeech = speech.stop;
  // Lật thẻ hoặc sang thẻ khác thì thôi đọc mặt cũ.
  useEffect(() => stopSpeech(), [s.index, s.revealed, stopSpeech]);
  const [error, setError] = useState<string | null>(null);
  const flipCard = useRef<FlipHandle>(null);
  const { kv } = useOffline();
  const check = useCheckCardAnswer();
  const hands = useHandsFree({
    card: currentCard(s),
    revealed: s.revealed,
    flip: () => flipCard.current?.flip(),
    grade,
    check: (cardId, text, back) => check.mutateAsync({ cardId, text, back }),
  });
  const finished = s.cards.length > 0 && isFinished(s);
  useEffect(() => {
    if (finished) void markTodayDone(kv, 'review');
  }, [finished, kv]);

  /** `true` khi đã lưu (hoặc thẻ không còn), tức là đã sang thẻ kế. */
  async function grade(g: Grade): Promise<boolean> {
    const next = choose(s, g, new Date(), randomUUID);
    const pending = next.pending ?? s.pending;
    if (!pending) return false;
    playFeedback(pending.grade === 'GOOD' ? 'correct' : 'select');
    setS(next);
    setError(null);
    try {
      await submit.mutateAsync({
        cardId: pending.cardId,
        grade: pending.grade,
        reviewedAt: pending.reviewedAt,
        key: pending.key,
      });
      setS((cur) => confirmPending(cur));
      return true;
    } catch (err) {
      if (isNotFound(err)) {
        setS((cur) => skipPending(cur));
        return true;
      }
      setError(errorText(err, tr('Chưa lưu được kết quả, vui lòng thử lại.')));
      return false;
    }
  }

  if (s.cards.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title={tr('Chưa có thẻ đến hạn')}
          description={
            data.nextDueAt
              ? tr('Thẻ kế tiếp đến hạn {0}.', relativeTime(data.nextDueAt))
              : undefined
          }
          action={finishAction(next, {
            label: tr('Về Thẻ'),
            onPress: () => router.navigate('/(tabs)/decks' as Href),
          })}
        />
      </Screen>
    );
  }
  if (isFinished(s)) {
    return (
      <SessionDone
        title={tr('Xong lượt ôn')}
        description={tr('Bạn đã ôn {0} thẻ.', s.reviewed)}
        action={finishAction(next, {
          label: tr('Về Thẻ'),
          onPress: () => router.navigate('/(tabs)/decks' as Href),
        })}
      />
    );
  }

  const card = currentCard(s)!;

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <SessionTop
        progress={{
          done: s.index,
          total: s.cards.length,
          label: tr('Đã ôn {0} trên {1} thẻ', s.index, s.cards.length),
        }}
        position={`${s.index + 1}/${s.cards.length}`}
      />
      <Screen width="reading">
        <SwipeCard
          // Đang chờ gửi lại một lượt: chỉ nút đúng mức đó được bấm, nên tắt vuốt.
          enabled={!submit.isPending && !s.pending}
          onSwipe={(g) => void grade(g)}
          cardKey={s.index}
          resetKey={`${s.index}:${s.pending?.key ?? ''}:${error ?? ''}`}
        >
          <FlipCard
            ref={flipCard}
            cardId={card.id}
            prompt={card.front}
            answer={card.back}
            source={card.sourceQuote}
            onFlip={(revealed) => revealed && setS((cur) => reveal(cur))}
          />
          <View style={styles.speaker}>
            <IconButton
              disabled={hands.on}
              icon={speech.speaking ? 'stop' : 'speaker'}
              label={
                speech.speaking
                  ? tr('Dừng đọc')
                  : s.revealed
                    ? tr('Đọc to mặt sau')
                    : tr('Đọc to mặt trước')
              }
              onPress={() => speech.toggle(s.revealed ? card.back : card.front)}
            />
          </View>
        </SwipeCard>
        {hands.available && (
          <Button
            label={hands.on ? tr('Dừng ôn rảnh tay') : tr('Ôn rảnh tay')}
            icon={hands.on ? 'stop' : 'play'}
            variant={hands.on ? 'secondary' : 'ghost'}
            onPress={() => (hands.on ? hands.stop() : void hands.start())}
          />
        )}
        {hands.on ? (
          <View accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
            <Txt variant="bodyStrong" style={{ textAlign: 'center' }}>
              {PHASE_TEXT[hands.phase]}
            </Txt>
            {hands.heard ? (
              <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
                {hands.heard}
              </Txt>
            ) : null}
          </View>
        ) : (
          <SpokenAnswer key={card.id} cardId={card.id} back={card.back} />
        )}
        {hands.error && <InlineError>{hands.error}</InlineError>}
        {error && <InlineError>{error}</InlineError>}
      </Screen>
      {/* Chưa lật thì chỉ có một việc là lật thẻ. Lượt chấm đang chờ gửi lại vẫn phải có nút. */}
      <ActionBar>
        {s.revealed || s.pending ? (
          <View style={styles.grades}>
            {GRADES.map((g) => (
              <Button
                key={g.grade}
                size="lg"
                label={g.label}
                icon={g.grade === 'GOOD' ? 'check' : 'x'}
                variant={g.grade === 'GOOD' ? 'primary' : 'secondary'}
                // Đang chờ một lượt: chỉ cho bấm lại đúng mức đó để gửi lại.
                disabled={submit.isPending || (!!s.pending && s.pending.grade !== g.grade)}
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

const styles = StyleSheet.create({
  speaker: { position: 'absolute', bottom: space.sm, alignSelf: 'center' },
  grades: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
