import { randomUUID } from 'expo-crypto';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useOffline } from '@/features/offline/offline-provider';
import { markTodayDone } from '@/lib/today-store';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DueFlashcardsResponse } from '@/contracts';
import {
  Button,
  EmptyState,
  FlipCard,
  InlineError,
  ProgressBar,
  Screen,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { finishAction } from '@/features/reviews/review-chain';
import { useSpeak } from '@/lib/speech';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useSubmitCardReview } from '../flashcards-api';
import {
  choose,
  confirmPending,
  currentCard,
  GRADES,
  isFinished,
  progressLabel,
  reveal,
  startSession,
  swipeGrade,
  type Grade,
} from '../review-session';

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
  const insets = useSafeAreaInsets();
  const submit = useSubmitCardReview();
  const [s, setS] = useState(() => startSession(data.cards));
  const speech = useSpeak();
  const stopSpeech = speech.stop;
  // Lật thẻ hoặc sang thẻ khác thì thôi đọc mặt cũ.
  useEffect(() => stopSpeech(), [s.index, s.revealed, stopSpeech]);
  const [error, setError] = useState<string | null>(null);
  // Vuốt thẻ (sau khi lật): phải = Nhớ, trái = Quên. Ref giữ hàm chấm mới nhất cho PanResponder tạo một lần.
  const onSwipe = useRef<(g: Grade) => void>(() => {});
  const canSwipe = useRef(false);
  const [dx] = useState(() => new Animated.Value(0));
  const [pan] = useState(() =>
    PanResponder.create({
      // Chỉ bắt vuốt ngang rõ ràng: chạm để lật và cuộn dọc vẫn hoạt động.
      onMoveShouldSetPanResponder: (_, g) =>
        canSwipe.current && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderMove: (_, g) => dx.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const picked = swipeGrade(g.dx);
        Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start();
        if (picked) onSwipe.current(picked);
      },
      onPanResponderTerminate: () =>
        Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
    }),
  );
  const { kv } = useOffline();
  const finished = s.cards.length > 0 && isFinished(s);
  useEffect(() => {
    if (finished) void markTodayDone(kv, 'review');
  }, [finished, kv]);

  if (s.cards.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title="Chưa có thẻ đến hạn"
          description={
            data.nextDueAt
              ? `Thẻ kế tiếp đến hạn ${relativeTime(data.nextDueAt)}.`
              : 'Thêm thẻ vào bộ để bắt đầu ôn.'
          }
          action={finishAction(next, {
            label: 'Về Thẻ',
            onPress: () => router.navigate('/(tabs)/decks' as Href),
          })}
        />
      </Screen>
    );
  }
  if (isFinished(s)) {
    return (
      <Screen width="reading">
        <EmptyState
          title="Xong lượt ôn"
          description={`Bạn đã ôn ${s.reviewed} thẻ.`}
          action={finishAction(next, {
            label: 'Về Thẻ',
            onPress: () => router.navigate('/(tabs)/decks' as Href),
          })}
        />
      </Screen>
    );
  }

  const card = currentCard(s)!;

  async function grade(g: Grade) {
    const next = choose(s, g, new Date(), randomUUID);
    const pending = next.pending ?? s.pending;
    if (!pending) return;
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
    } catch (err) {
      setError(errorText(err, 'Chưa gửi được Mức nhớ, vui lòng thử lại.'));
    }
  }

  onSwipe.current = (g) => void grade(g);
  // Đang chờ gửi lại một lượt: chỉ nút đúng mức đó được bấm, nên tắt vuốt.
  canSwipe.current = s.revealed && !submit.isPending && !s.pending;

  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen width="reading" bottomSpace={130 + insets.bottom}>
        <Animated.View
          {...pan.panHandlers}
          style={{
            transform: [
              { translateX: dx },
              {
                rotate: dx.interpolate({ inputRange: [-300, 300], outputRange: ['-8deg', '8deg'] }),
              },
            ],
          }}
        >
          <FlipCard
            cardId={card.id}
            prompt={card.front}
            answer={card.back}
            onFlip={(revealed) => revealed && setS((cur) => reveal(cur))}
          />
        </Animated.View>
        {s.revealed && (
          <Txt variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
            Vuốt phải: Nhớ · Vuốt trái: Quên
          </Txt>
        )}
        <Button
          label={speech.speaking ? 'Dừng đọc' : s.revealed ? 'Đọc to mặt sau' : 'Đọc to mặt trước'}
          icon={speech.speaking ? 'stop' : 'speaker'}
          variant="ghost"
          size="sm"
          onPress={() => speech.toggle(s.revealed ? card.back : card.front)}
        />
        {error && <InlineError>{error}</InlineError>}
      </Screen>
      <ActionBar>
        <View style={styles.bar}>
          <View style={{ gap: 6 }}>
            <Txt variant="caption" tone="subtle">
              {progressLabel(s)}
            </Txt>
            <ProgressBar
              value={s.index}
              max={s.cards.length}
              label={`Đã ôn ${s.index} trên ${s.cards.length} thẻ`}
            />
          </View>
          {s.revealed && (
            <View style={styles.grades}>
              {GRADES.map((g) => (
                <Button
                  key={g.grade}
                  label={g.label}
                  variant={g.grade === 'GOOD' ? 'primary' : 'secondary'}
                  // Đang chờ một lượt: chỉ cho bấm lại đúng mức đó để gửi lại.
                  disabled={submit.isPending || (!!s.pending && s.pending.grade !== g.grade)}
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

const styles = StyleSheet.create({
  bar: { flex: 1, gap: space.sm },
  grades: { flexDirection: 'row', gap: space.sm },
});
