import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Icon,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  InlineError,
  LoadingState,
  PageHeader,
  Screen,
  SectionTitle,
  Txt,
} from '@/components/ui';
import { CourseChips } from '@/features/flashcards/components/course-chips';
import { CARD_LIMITS } from '@/features/flashcards/card-limits';
import { cardCountLabel, deckStats } from '@/features/flashcards/deck-stats';
import { useCreateDeck, useDecks, useDueCardCount } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/** W1: Bộ thẻ tự tạo (ADR 005: tách khỏi ôn câu hỏi bài tập ở Tổng quan). */
export default function DecksScreen() {
  const p = usePalette();
  const decks = useDecks();
  const due = useDueCardCount();
  const create = useCreateDeck();
  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function onCreate() {
    const trimmed = name.trim();
    if (!trimmed) return setFormError('Vui lòng nhập tên bộ thẻ.');
    setFormError(null);
    try {
      await create.mutateAsync({ title: trimmed, ...(courseId ? { courseId } : {}) });
      setName('');
      setCourseId(null);
    } catch (e) {
      setFormError(errorText(e, 'Không tạo được bộ thẻ, vui lòng thử lại.'));
    }
  }

  return (
    <Screen
      width="reading"
      topInset
      onRefresh={() => Promise.all([decks.refetch(), due.refetch()])}
    >
      <PageHeader title="Thẻ" description="Bộ thẻ bạn tự tạo, ôn theo lịch nhắc lại." />

      {(due.data ?? 0) > 0 && (
        <Card emphasis="strong">
          <View style={{ gap: space.md }}>
            <View style={styles.row}>
              <Icon name="list" size={24} color={p.primary} />
              <Txt variant="heading" style={{ flex: 1 }}>
                Ôn thẻ hôm nay · {due.data} thẻ đến hạn
              </Txt>
            </View>
            <Button
              label="Ôn ngay"
              size="lg"
              fullWidth
              onPress={() => router.push(routes.deckReview())}
            />
          </View>
        </Card>
      )}

      <Card>
        <View style={{ gap: space.md }}>
          <Field
            label="Tên bộ thẻ"
            value={name}
            onChangeText={setName}
            maxLength={CARD_LIMITS.title}
            error={formError ?? undefined}
          />
          <CourseChips value={courseId} onChange={setCourseId} />
          <Button
            label="Tạo bộ thẻ"
            icon="plus"
            loading={create.isPending}
            onPress={() => void onCreate()}
          />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Button
          label="Sinh thẻ bằng AI"
          variant="secondary"
          icon="sparkles"
          onPress={() => router.push(routes.generateCards)}
        />
        <Button label="Thẻ nháp" variant="secondary" onPress={() => router.push(routes.drafts())} />
      </View>

      <SectionTitle title="Bộ thẻ của bạn" />
      {decks.isLoading ? (
        <LoadingState rows={3} height={72} label="Đang tải bộ thẻ" />
      ) : decks.error ? (
        <ErrorState
          title="Không tải được danh sách bộ thẻ"
          description={errorText(decks.error, 'Vui lòng thử lại.')}
          onRetry={() => decks.refetch()}
        />
      ) : !decks.data?.decks.length ? (
        <EmptyState title="Chưa có bộ thẻ nào" description="Tạo bộ thẻ đầu tiên ở trên." />
      ) : (
        decks.data.decks.map((d) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityLabel={`Mở bộ thẻ ${d.title}`}
            onPress={() => router.push(routes.deck(d.id))}
          >
            <Card>
              <View style={styles.row}>
                <View style={[styles.badge, { backgroundColor: p.brandSoft }]}>
                  <Icon name="layers" size={22} color={p.primary} />
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Txt variant="bodyStrong" numberOfLines={2}>
                    {d.title}
                  </Txt>
                  <Txt variant="caption" tone="subtle">
                    {cardCountLabel(d.cardCount)} ·{' '}
                    {deckStats(d)
                      .map((x) => `${x.label} ${x.value}`)
                      .join(' · ')}
                  </Txt>
                </View>
                <Icon name="chevron-right" size={18} color={p.fgSubtle} />
              </View>
            </Card>
          </Pressable>
        ))
      )}
      {create.isError && !formError && (
        <InlineError>{errorText(create.error, 'Không tạo được bộ thẻ.')}</InlineError>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
