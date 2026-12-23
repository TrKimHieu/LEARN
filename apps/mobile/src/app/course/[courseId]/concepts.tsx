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
import { useConcepts, useMakeConceptDeck } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { matchesSearch } from '@/lib/text-search';
import { space } from '@/theme/tokens';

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
    <ListScreen
      width="reading"
      data={shown}
      keyOf={(c) => c.id}
      onRefresh={() => concepts.refetch()}
      header={
        <>
          {all.length > 0 && (
            <Button
              label={`Tạo bộ thẻ từ ${all.length} thuật ngữ`}
              icon="layers"
              fullWidth
              loading={makeDeck.isPending}
              onPress={() =>
                makeDeck.mutate(undefined, {
                  onSuccess: (deck) => router.push(routes.deck(deck.deckId)),
                })
              }
            />
          )}
          {makeDeck.error && (
            <InlineError>
              {errorText(makeDeck.error, 'Không tạo được bộ thẻ, vui lòng thử lại.')}
            </InlineError>
          )}
          <SearchField label="Tìm thuật ngữ" count={all.length} value={query} onChange={setQuery} />
          {concepts.isLoading && <LoadingState rows={4} height={72} label="Đang tải thuật ngữ" />}
          {concepts.error && (
            <ErrorState
              title="Không tải được thuật ngữ"
              description={errorText(concepts.error, 'Vui lòng thử lại.')}
              onRetry={() => void concepts.refetch()}
            />
          )}
          {concepts.data && shown.length === 0 && (
            <EmptyState
              compact
              title={all.length ? 'Không có kết quả' : 'Khoá này chưa có thuật ngữ'}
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
              <Txt variant="caption" tone="subtle">{`Còn gọi: ${c.aliases.join(', ')}`}</Txt>
            )}
          </Card>
        </View>
      )}
    />
  );
}
