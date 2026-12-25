import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineError,
  ListScreen,
  LoadingState,
  SearchField,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { useConcepts, useMakeConceptDeck } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Bảng thuật ngữ của khoá theo chương, tạo bộ thẻ một chạm (spec §4 1.3, 3.3). */
export default function ConceptsScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const concepts = useConcepts(courseId);
  const makeDeck = useMakeConceptDeck(courseId);
  const [query, setQuery] = useState('');
  const all = concepts.data?.concepts ?? [];
  const shown = all.filter((c) =>
    matchesSearch([c.term, ...c.aliases, c.definition].join(' '), query),
  );
  return (
    <View style={{ flex: 1 }}>
      <ListScreen
        width="reading"
        data={shown}
        keyOf={(c) => c.id}
        onRefresh={() => concepts.refetch()}
        header={
          <>
            <SearchField
              label={tr('Tìm thuật ngữ')}
              count={all.length}
              value={query}
              onChange={setQuery}
            />
            {concepts.isLoading && (
              <LoadingState rows={4} height={72} label={tr('Đang tải thuật ngữ')} />
            )}
            {!concepts.data && !concepts.isLoading && (
              <ErrorState
                title={tr('Không tải được thuật ngữ')}
                description={errorText(concepts.error, tr('Vui lòng thử lại.'))}
                onRetry={() => void concepts.refetch()}
              />
            )}
            {concepts.data && shown.length === 0 && (
              <EmptyState
                compact={all.length > 0}
                title={all.length ? tr('Không có kết quả') : tr('Khoá này chưa có thuật ngữ')}
              />
            )}
          </>
        }
        renderItem={(c, i) => (
          <View style={{ gap: space.sm }}>
            {c.unitTitle && c.unitId !== shown[i - 1]?.unitId && (
              <Txt variant="heading" accessibilityRole="header">
                {c.unitTitle}
              </Txt>
            )}
            <Card style={{ gap: space.xs }}>
              <Txt variant="smallStrong">{c.term}</Txt>
              <Txt variant="small">{c.definition}</Txt>
              {c.aliases.length > 0 && (
                <Txt variant="caption" tone="subtle">
                  {tr('Còn gọi: {0}', c.aliases.join(', '))}
                </Txt>
              )}
            </Card>
          </View>
        )}
      />
      {all.length > 0 && (
        <ActionBar>
          <View style={{ flex: 1, gap: space.sm }}>
            {makeDeck.error && (
              <InlineError>
                {errorText(makeDeck.error, tr('Không tạo được bộ thẻ, vui lòng thử lại.'))}
              </InlineError>
            )}
            <Button
              label={tr('Tạo bộ thẻ từ {0} thuật ngữ', all.length)}
              icon="layers"
              size="lg"
              fullWidth
              loading={makeDeck.isPending}
              onPress={() =>
                makeDeck.mutate(undefined, {
                  onSuccess: (deck) => router.push(routes.deck(deck.deckId)),
                })
              }
            />
          </View>
        </ActionBar>
      )}
    </View>
  );
}
