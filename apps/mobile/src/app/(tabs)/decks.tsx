import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Icon,
  IconButton,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Screen,
  SectionTitle,
  Sheet,
  Txt,
} from '@/components/ui';
import { NewDeckSheet } from '@/features/flashcards/components/new-deck-sheet';
import { cardCountLabel, deckStats } from '@/features/flashcards/deck-stats';
import { useDecks, useDrafts, useDueCardCount } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Tab Thẻ (G7 §5.5): thẻ đến hạn, nhắc thẻ nháp, danh sách bộ thẻ. Tạo bộ thẻ và sinh thẻ AI nằm sau
 * nút "+" — không còn form chiếm chỗ đầu màn.
 */
export default function DecksScreen() {
  const p = usePalette();
  const decks = useDecks();
  const due = useDueCardCount();
  const drafts = useDrafts();
  const draftCount = drafts.data?.drafts.length ?? 0;
  const [menu, setMenu] = useState(false);
  const [creating, setCreating] = useState(false);
  const goGenerate = () => {
    setMenu(false);
    router.push(routes.generateCards);
  };
  const newDeck = () => {
    setMenu(false);
    setCreating(true);
  };

  return (
    <Screen
      width="reading"
      topInset
      onRefresh={() => Promise.all([decks.refetch(), due.refetch()])}
    >
      <PageHeader
        title="Thẻ"
        action={<IconButton icon="plus" label="Thêm" onPress={() => setMenu(true)} size={44} />}
      />

      {(due.data ?? 0) > 0 && (
        <Card emphasis="strong">
          <View style={styles.row}>
            <Icon name="list" size={24} color={p.primary} />
            <Txt variant="heading" style={{ flex: 1 }}>
              {`${due.data} thẻ đến hạn`}
            </Txt>
            <Button label="Ôn" onPress={() => router.push(routes.deckReview())} />
          </View>
        </Card>
      )}

      {draftCount > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${draftCount} thẻ AI đang chờ duyệt`}
          onPress={() => router.push(routes.drafts())}
        >
          <Card>
            <View style={styles.row}>
              <Icon name="sparkles" size={20} color={p.primary} />
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {`${draftCount} thẻ AI đang chờ duyệt`}
              </Txt>
              <Icon name="chevron-right" size={18} color={p.fgSubtle} />
            </View>
          </Card>
        </Pressable>
      )}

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
        <View style={{ gap: space.sm }}>
          <EmptyState
            title="Chưa có bộ thẻ nào"
            description="Thẻ giúp nhớ thuật ngữ. Để AI sinh thẻ từ tài liệu của bạn."
            action={{ label: 'Sinh thẻ bằng AI', icon: 'sparkles', onPress: goGenerate }}
          />
          <Button label="Tự tạo bộ thẻ" variant="ghost" onPress={newDeck} />
        </View>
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

      <Sheet open={menu} onClose={() => setMenu(false)} title="Thêm">
        <Button label="Bộ thẻ mới" icon="plus" variant="secondary" fullWidth onPress={newDeck} />
        <Button label="Sinh thẻ bằng AI" icon="sparkles" fullWidth onPress={goGenerate} />
      </Sheet>
      <NewDeckSheet open={creating} onClose={() => setCreating(false)} />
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
