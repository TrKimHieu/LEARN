import { StyleSheet, View } from 'react-native';
import { Button, Card, Icon, InlineError, ProgressBar, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useClaimQuest, useGame } from '../game-api';

/** 3 nhiệm vụ hôm nay và số đã xong trong tháng (spec §4 4.3). */
export function QuestsCard() {
  const p = usePalette();
  const game = useGame().data;
  const claim = useClaimQuest();
  if (!game) return null;
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Txt variant="heading">Nhiệm vụ hôm nay</Txt>
        {game.questsThisMonth > 0 && (
          <Txt variant="caption" tone="subtle">
            {`Tháng này xong ${game.questsThisMonth} nhiệm vụ`}
          </Txt>
        )}
      </View>
      {game.quests.map((q) => {
        const done = q.progress >= q.target;
        return (
          <View key={q.code} style={styles.row}>
            <View style={{ flex: 1, gap: space.xs }}>
              <Txt variant="smallStrong">{q.title}</Txt>
              <ProgressBar
                value={q.progress}
                max={q.target}
                height={8}
                label={`${q.title}: ${q.progress} trên ${q.target}`}
              />
            </View>
            {q.claimed ? (
              <View accessible accessibilityLabel={`Đã nhận ${q.xp} XP`} style={styles.done}>
                <Icon name="check" size={18} color={p.ok} />
                <Txt variant="smallStrong" style={{ color: p.ok }}>{`${q.xp} XP`}</Txt>
              </View>
            ) : done ? (
              <Button
                label={`Nhận ${q.xp} XP`}
                size="sm"
                loading={claim.isPending && claim.variables === q.code}
                disabled={claim.isPending}
                onPress={() => claim.mutate(q.code)}
              />
            ) : (
              <Txt variant="small" tone="subtle">{`${q.progress}/${q.target}`}</Txt>
            )}
          </View>
        );
      })}
      {claim.error && (
        <InlineError>{errorText(claim.error, 'Không nhận được, vui lòng thử lại.')}</InlineError>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
