import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Flashcard } from '@/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  InlineError,
  ListScreen,
  LoadingState,
  Screen,
  SearchField,
  MenuGroup,
  MenuItem,
  Sheet,
  Txt,
} from '@/components/ui';
import { CardSheet } from '@/features/flashcards/components/card-sheet';
import { CourseChips } from '@/features/flashcards/components/course-chips';
import { CARD_LIMITS } from '@/features/flashcards/card-limits';
import { cardCountLabel, deckStats } from '@/features/flashcards/deck-stats';
import { useDeck, useDeleteDeck, usePatchDeck } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { space } from '@/theme/tokens';

export default function DeckScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const deck = useDeck(deckId);
  const patchDeck = usePatchDeck(deckId);
  const deleteDeck = useDeleteDeck(deckId);
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // `null`: bảng đóng; `'new'`: thêm thẻ; còn lại là thẻ đang sửa.
  const [editing, setEditing] = useState<Flashcard | 'new' | null>(null);

  if (deck.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={3} height={64} label="Đang tải bộ thẻ" />
      </Screen>
    );
  if (deck.error || !deck.data) {
    return (
      <Screen width="reading">
        <ErrorState
          title="Không tải được bộ thẻ"
          description={errorText(deck.error, 'Vui lòng thử lại.')}
          onRetry={() => deck.refetch()}
        />
      </Screen>
    );
  }
  const d = deck.data.deck;
  const cards = deck.data.cards;
  const shown = cards.filter((c) => matchesSearch(`${c.front} ${c.back}`, query));

  async function onDeleteDeck() {
    const ok = await confirmAction({
      title: 'Xoá bộ thẻ này?',
      message: 'Mọi thẻ và lịch ôn trong bộ sẽ mất.',
      confirmLabel: 'Xoá bộ thẻ',
    });
    if (!ok) return;
    await deleteDeck
      .mutateAsync()
      .then(() => router.back())
      .catch(() => undefined);
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: d.title,
          headerRight: () => (
            <View style={{ flexDirection: 'row' }}>
              <IconButton icon="plus" label="Thêm thẻ" onPress={() => setEditing('new')} />
              <IconButton icon="more" label="Thêm" onPress={() => setMenuOpen(true)} />
            </View>
          ),
        }}
      />
      <ListScreen
        width="reading"
        data={shown}
        keyOf={(c) => c.id}
        onRefresh={() => deck.refetch()}
        header={
          <>
            <Txt variant="caption" tone="subtle">
              {cardCountLabel(d.cardCount)} ·{' '}
              {deckStats(d)
                .map((x) => `${x.label} ${x.value}`)
                .join(' · ')}
            </Txt>
            {d.dueCount > 0 && (
              <Button
                label="Ôn bộ này"
                fullWidth
                onPress={() => router.push(routes.deckReview(d.id))}
              />
            )}
            {cards.length === 0 && (
              <EmptyState
                title="Chưa có thẻ"
                action={{ label: 'Thêm thẻ', icon: 'plus', onPress: () => setEditing('new') }}
              />
            )}
            <SearchField label="Tìm thẻ" count={cards.length} value={query} onChange={setQuery} />
            {cards.length > 0 && shown.length === 0 && (
              <EmptyState compact title="Không có kết quả" />
            )}
          </>
        }
        renderItem={(c) => (
          <Card padded={false}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Thẻ ${c.front}`}
              onPress={() => setEditing(c)}
              style={({ pressed }) => ({
                padding: space.md,
                gap: space.xs,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Txt variant="smallStrong">{c.front}</Txt>
              <Txt variant="small" tone="subtle">
                {c.back}
              </Txt>
            </Pressable>
          </Card>
        )}
      />

      <CardSheet
        open={editing !== null}
        card={editing === 'new' ? null : editing}
        deckId={d.id}
        onClose={() => setEditing(null)}
      />

      <Sheet
        open={menuOpen}
        onClose={() => {
          setMenuOpen(false);
          setRenaming(null);
        }}
        title={renaming === null ? undefined : 'Đổi tên bộ thẻ'}
      >
        {renaming === null ? (
          <>
            <MenuGroup>
              <MenuItem icon="edit" label="Đổi tên" onPress={() => setRenaming(d.title)} />
            </MenuGroup>
            <CourseChips
              value={d.courseId ?? null}
              onChange={(courseId) => patchDeck.mutate({ courseId })}
            />
            <MenuGroup>
              <MenuItem
                icon="trash"
                label="Xoá bộ thẻ"
                tone="bad"
                disabled={deleteDeck.isPending}
                onPress={() => void onDeleteDeck()}
              />
            </MenuGroup>
          </>
        ) : (
          <>
            <Field
              label="Tên bộ thẻ"
              value={renaming}
              onChangeText={setRenaming}
              maxLength={CARD_LIMITS.title}
              autoFocus
            />
            <Button
              label="Lưu tên"
              fullWidth
              loading={patchDeck.isPending}
              disabled={!renaming.trim()}
              onPress={() =>
                patchDeck.mutate({ title: renaming.trim() }, { onSuccess: () => setRenaming(null) })
              }
            />
          </>
        )}
        {patchDeck.error && (
          <InlineError>
            {errorText(patchDeck.error, 'Không lưu được, vui lòng thử lại.')}
          </InlineError>
        )}
        {deleteDeck.error && (
          <InlineError>
            {errorText(deleteDeck.error, 'Không xoá được bộ thẻ, vui lòng thử lại.')}
          </InlineError>
        )}
      </Sheet>
    </>
  );
}
