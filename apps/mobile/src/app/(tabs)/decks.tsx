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
  ListScreen,
  SearchField,
  MenuGroup,
  MenuItem,
  SHEET_CLOSE_MS,
  Sheet,
  Txt,
} from '@/components/ui';
import { NewDeckSheet } from '@/features/flashcards/components/new-deck-sheet';
import { cardCountLabel } from '@/features/flashcards/deck-stats';
import { useDecks, useDrafts } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Tab Thẻ (G7 §5.5): thẻ đến hạn, nhắc thẻ nháp, danh sách bộ thẻ. Tạo bộ thẻ và sinh thẻ AI nằm sau
 * nút "+" — không còn form chiếm chỗ đầu màn.
 */
export default function DecksScreen() {
  const p = usePalette();
  const decks = useDecks();
  const drafts = useDrafts();
  const draftCount = drafts.data?.drafts.length ?? 0;
  const [menu, setMenu] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const list = decks.data?.decks ?? [];
  const shown = list.filter((d) => matchesSearch(d.title, query));
  const goGenerate = () => {
    setMenu(false);
    router.push(routes.generateCards);
  };
  const newDeck = () => {
    setMenu(false);
    // Đợi bảng ⋯ đóng hẳn (iOS).
    setTimeout(() => setCreating(true), menu ? SHEET_CLOSE_MS : 0);
  };

  return (
    <>
      <ListScreen
        width="reading"
        topInset
        data={shown}
        keyOf={(d) => d.id}
        onRefresh={() => decks.refetch()}
        header={
          <>
            <View style={{ alignSelf: 'flex-end' }}>
              <IconButton icon="plus" label="Thêm" onPress={() => setMenu(true)} size={44} />
            </View>

            {draftCount > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${draftCount} thẻ AI đang chờ duyệt`}
                onPress={() => router.push(routes.drafts())}
              >
                <Card>
                  <View style={styles.row}>
                    <Icon name="sparkles" size={20} color={p.fg} />
                    <Txt variant="bodyStrong" style={{ flex: 1 }}>
                      {`${draftCount} thẻ AI đang chờ duyệt`}
                    </Txt>
                    <Icon name="chevron-right" size={18} color={p.fgSubtle} />
                  </View>
                </Card>
              </Pressable>
            )}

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
                  action={{ label: 'Sinh thẻ bằng AI', icon: 'sparkles', onPress: goGenerate }}
                />
                <Button label="Tự tạo bộ thẻ" variant="ghost" onPress={newDeck} />
              </View>
            ) : shown.length === 0 ? (
              <EmptyState compact title="Không có kết quả" />
            ) : null}
            <SearchField label="Tìm bộ thẻ" count={list.length} value={query} onChange={setQuery} />
          </>
        }
        renderItem={(d) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mở bộ thẻ ${d.title}`}
            onPress={() => router.push(routes.deck(d.id))}
          >
            <Card>
              <View style={styles.row}>
                <View style={[styles.badge, { backgroundColor: p.muted }]}>
                  <Icon name="layers" size={22} color={p.fg} />
                </View>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Txt variant="bodyStrong" numberOfLines={2}>
                    {d.title}
                  </Txt>
                  <Txt variant="caption" tone="subtle">
                    {cardCountLabel(d.cardCount)}
                    {d.dueCount > 0 ? ` · ${d.dueCount} thẻ đến hạn` : ''}
                  </Txt>
                </View>
                <Icon name="chevron-right" size={18} color={p.fgSubtle} />
              </View>
            </Card>
          </Pressable>
        )}
      />

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <MenuGroup>
          <MenuItem icon="plus" label="Bộ thẻ mới" onPress={newDeck} />
          <MenuItem icon="sparkles" label="Sinh thẻ bằng AI" onPress={goGenerate} />
        </MenuGroup>
      </Sheet>
      <NewDeckSheet open={creating} onClose={() => setCreating(false)} />
    </>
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
