import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, ProgressBar, SectionTitle, Txt } from '@/components/ui';
import type { NextUp } from '@/features/learning/path/use-next-up';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useClaimQuest, useGame } from '../game-api';
import { tr } from '@/i18n';
import { serverText } from '@/i18n/server-text';

/** Nhiệm vụ hôm nay: chạm là đi làm. Số phút học đã có ở vòng tròn phía trên nên không nhắc lại. */
export function QuestsCard({ next }: { next: NextUp }) {
  const p = usePalette();
  const game = useGame().data;
  const claim = useClaimQuest();
  const { mutate, isPending, isError } = claim;

  // Làm xong là được tính, không bắt bấm nhận.
  const unclaimed = game?.quests.find((q) => q.progress >= q.target && !q.claimed)?.code;
  useEffect(() => {
    if (unclaimed && !isPending && !isError) mutate(unclaimed);
  }, [unclaimed, isPending, isError, mutate]);

  const quests = game?.quests.filter((q) => q.code !== 'GOAL') ?? [];
  if (quests.length === 0) return null;
  const open = (code: string) =>
    code === 'REVIEW_10' ? router.navigate('/practice' as Href) : router.push(next.practice);
  return (
    <View>
      <SectionTitle title={tr('Nhiệm vụ hôm nay')} />
      <Card style={{ gap: space.sm }}>
        {quests.map((q) => {
          const done = q.progress >= q.target;
          const title = serverText(q.title) ?? q.title;
          return (
            <Pressable
              key={q.code}
              onPress={() => open(q.code)}
              disabled={done}
              accessibilityRole="button"
              accessibilityLabel={`${title}: ${done ? tr('đã xong') : tr('{0} trên {1}', q.progress, q.target)}`}
              style={styles.row}
            >
              <View style={{ flex: 1, gap: space.xs }}>
                <View style={styles.title}>
                  <Txt variant="smallStrong" style={{ flex: 1 }}>
                    {title}
                  </Txt>
                  {!done && <Txt variant="small" tone="subtle">{`${q.progress}/${q.target}`}</Txt>}
                </View>
                <ProgressBar
                  value={q.progress}
                  max={q.target}
                  height={8}
                  fill={done ? p.ok : undefined}
                />
              </View>
              {done ? (
                <Icon name="circle-check" size={22} filled color={p.ok} />
              ) : (
                <Icon name="chevron-right" size={18} color={p.fg} />
              )}
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
