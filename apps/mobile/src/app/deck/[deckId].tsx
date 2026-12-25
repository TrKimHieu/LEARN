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
import { SwipeToDelete } from '@/components/swipe-to-delete';
import { UndoBar } from '@/components/undo-bar';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { CardSheet } from '@/features/flashcards/components/card-sheet';
import { CourseChips } from '@/features/flashcards/components/course-chips';
import { CARD_LIMITS } from '@/features/flashcards/card-limits';
import { cardCountLabel, deckStats } from '@/features/flashcards/deck-stats';
import {
  useDeck,
  useDeleteCard,
  useDeleteDeck,
  usePatchDeck,
} from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { useUndoable } from '@/lib/use-undoable';
import { confirmDiscard } from '@/lib/use-unsaved';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

export default function DeckScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const deck = useDeck(deckId);
  const patchDeck = usePatchDeck(deckId);
  const deleteDeck = useDeleteDeck(deckId);
  const deleteCard = useDeleteCard();
  const removal = useUndoable((c: Flashcard) => deleteCard.mutate(c.id));
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // `null`: bảng đóng; `'new'`: thêm thẻ; còn lại là thẻ đang sửa.
  const [editing, setEditing] = useState<Flashcard | 'new' | null>(null);

  if (deck.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={3} height={64} label={tr('Đang tải bộ thẻ')} />
      </Screen>
    );
  if (!deck.data) {
    return (
      <Screen width="reading">
        <ErrorState
          title={tr('Không tải được bộ thẻ')}
          description={errorText(deck.error, tr('Vui lòng thử lại.'))}
          onRetry={() => deck.refetch()}
        />
      </Screen>
    );
  }
  const d = deck.data.deck;
  const cards = deck.data.cards.filter((c) => c.id !== removal.pending?.id);
  const failed = deleteCard.error ?? patchDeck.error;
  const shown = cards.filter((c) => matchesSearch(`${c.front} ${c.back}`, query));

  function openMenu() {
    patchDeck.reset();
    deleteDeck.reset();
    setMenuOpen(true);
  }

  async function closeMenu() {
    if (renaming !== null && renaming !== d.title && !(await confirmDiscard())) return;
    setMenuOpen(false);
    setRenaming(null);
  }

  async function onDeleteDeck() {
    const ok = await confirmAction({
      title: tr('Xoá bộ thẻ này?'),
      message: tr('Mọi thẻ và lịch ôn trong bộ sẽ mất.'),
      confirmLabel: tr('Xoá bộ thẻ'),
    });
    if (!ok) return;
    await deleteDeck
      .mutateAsync()
      .then(() => router.back())
      .catch(() => undefined);
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: d.title,
          headerRight: () => <IconButton icon="more" label={tr('Thêm')} onPress={openMenu} />,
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
              {[
                cardCountLabel(d.cardCount),
                ...deckStats(d)
                  .filter((x) => x.value > 0)
                  .map((x) => `${x.label} ${x.value}`),
              ].join(' · ')}
            </Txt>
            {failed && (
              <InlineError>
                {errorText(failed, tr('Không lưu được, vui lòng thử lại.'))}
              </InlineError>
            )}
            {cards.length === 0 && <EmptyState title={tr('Chưa có thẻ')} />}
            <SearchField
              label={tr('Tìm thẻ')}
              count={cards.length}
              value={query}
              onChange={setQuery}
            />
            {cards.length > 0 && shown.length === 0 && (
              <EmptyState compact title={tr('Không có kết quả')} />
            )}
          </>
        }
        renderItem={(c) => (
          <SwipeToDelete onDelete={() => removal.add(c)}>
            <Card padded={false}>
              <Pressable
                accessibilityActions={[{ name: 'delete', label: tr('Xoá thẻ') }]}
                onAccessibilityAction={() => removal.add(c)}
                accessibilityRole="button"
                accessibilityLabel={tr('Thẻ {0}', c.front)}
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
          </SwipeToDelete>
        )}
      />

      {removal.pending && (
        <UndoBar key={removal.pending.id} label={tr('Đã xoá thẻ')} onUndo={removal.undo} />
      )}
      <ActionBar>
        <Button
          label={tr('Thêm thẻ')}
          variant={d.dueCount > 0 ? 'secondary' : 'primary'}
          size="lg"
          style={{ flex: 1 }}
          onPress={() => setEditing('new')}
        />
        {d.dueCount > 0 && (
          <Button
            label={tr('Ôn bộ này')}
            size="lg"
            style={{ flex: 1 }}
            onPress={() => router.push(routes.deckReview(d.id))}
          />
        )}
      </ActionBar>

      <CardSheet
        open={editing !== null}
        card={editing === 'new' ? null : editing}
        deckId={d.id}
        onClose={() => setEditing(null)}
      />

      <Sheet
        open={menuOpen}
        onClose={() => void closeMenu()}
        title={renaming === null ? undefined : tr('Đổi tên bộ thẻ')}
      >
        {renaming === null ? (
          <>
            <MenuGroup>
              <MenuItem icon="edit" label={tr('Đổi tên')} onPress={() => setRenaming(d.title)} />
            </MenuGroup>
            <CourseChips
              value={d.courseId ?? null}
              onChange={(courseId) => patchDeck.mutate({ courseId })}
            />
            <MenuGroup>
              <MenuItem
                icon="trash"
                label={tr('Xoá bộ thẻ')}
                tone="bad"
                disabled={deleteDeck.isPending}
                onPress={() => void onDeleteDeck()}
              />
            </MenuGroup>
          </>
        ) : (
          <>
            <Field
              label={tr('Tên bộ thẻ')}
              value={renaming}
              onChangeText={setRenaming}
              maxLength={CARD_LIMITS.title}
              autoFocus
            />
            <Button
              label={tr('Lưu tên')}
              fullWidth
              disabled={!renaming.trim()}
              onPress={() => {
                patchDeck.mutate({ title: renaming.trim() });
                setRenaming(null);
              }}
            />
          </>
        )}
        {patchDeck.error && (
          <InlineError>
            {errorText(patchDeck.error, tr('Không lưu được, vui lòng thử lại.'))}
          </InlineError>
        )}
        {deleteDeck.error && (
          <InlineError>
            {errorText(deleteDeck.error, tr('Không xoá được bộ thẻ, vui lòng thử lại.'))}
          </InlineError>
        )}
      </Sheet>
    </View>
  );
}
