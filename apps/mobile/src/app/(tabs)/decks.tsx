import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Icon,
  type IconName,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  ListScreen,
  SearchField,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { NewDeckSheet } from '@/features/flashcards/components/new-deck-sheet';
import { cardCountLabel } from '@/features/flashcards/deck-stats';
import { generationState } from '@/features/flashcards/drafts-logic';
import {
  useActiveFlashcardJob,
  useDecks,
  useDrafts,
  useFlashcardJob,
} from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/**
 * Tab Thẻ (G7 §5.5): nhắc thẻ nháp, danh sách bộ thẻ. Tạo bộ thẻ và sinh thẻ AI là hai nút ở đáy.
 */
export default function DecksScreen() {
  const p = usePalette();
  const decks = useDecks();
  const drafts = useDrafts();
  const active = useActiveFlashcardJob();
  const job = generationState(useFlashcardJob(active).data);
  const draftCount = drafts.data?.drafts.length ?? 0;
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const list = decks.data?.decks ?? [];
  const shown = list.filter((d) => matchesSearch(d.title, query));

  return (
    <View style={{ flex: 1 }}>
      <ListScreen
        width="reading"
        topInset
        data={shown}
        keyOf={(d) => d.id}
        onRefresh={() => Promise.all([decks.refetch(), drafts.refetch()])}
        header={
          <>
            {active && (job === 'running' || job === 'failed') && (
              <AiRow
                icon={job === 'failed' ? 'alert' : 'sparkles'}
                label={job === 'failed' ? 'Chưa tạo được thẻ' : 'Đang tạo thẻ'}
                onPress={() => router.push(routes.generateCards)}
              />
            )}
            {draftCount > 0 && (
              <AiRow
                icon="sparkles"
                label={`${draftCount} thẻ AI đang chờ duyệt`}
                onPress={() => router.push(routes.drafts())}
              />
            )}

            {decks.isLoading ? (
              <LoadingState rows={3} height={72} label="Đang tải bộ thẻ" />
            ) : !decks.data ? (
              <ErrorState
                title="Không tải được danh sách bộ thẻ"
                description={errorText(decks.error, 'Vui lòng thử lại.')}
                onRetry={() => decks.refetch()}
              />
            ) : !list.length ? (
              <EmptyState title="Chưa có bộ thẻ nào" />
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
                    {d.dueCount > 0 ? ` · ${d.dueCount} đến hạn` : ''}
                  </Txt>
                </View>
                <Icon name="chevron-right" size={18} color={p.fgSubtle} />
              </View>
            </Card>
          </Pressable>
        )}
      />

      <ActionBar inTabs>
        <Button
          label="Bộ thẻ mới"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => setCreating(true)}
        />
        <Button
          label="Tạo bằng AI"
          accessibilityLabel="Tạo thẻ bằng AI"
          style={{ flex: 1 }}
          onPress={() => router.push(routes.generateCards)}
        />
      </ActionBar>
      <NewDeckSheet open={creating} onClose={() => setCreating(false)} />
    </View>
  );
}

function AiRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      <Card>
        <View style={styles.row}>
          <Icon name={icon} size={20} color={p.fg} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {label}
          </Txt>
          <Icon name="chevron-right" size={18} color={p.fgSubtle} />
        </View>
      </Card>
    </Pressable>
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
