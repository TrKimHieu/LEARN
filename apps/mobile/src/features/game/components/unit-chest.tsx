import type { ChestReward, PathUnit } from '@learn/contracts';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Icon, InlineError, Sheet, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { useOpenChest } from '../game-api';
import { rewardText } from '../game-text';

/** Rương cuối chương (spec §4 4.4): xong mọi bài thì mở được một lần. */
export function UnitChest({ courseId, unit }: { courseId: string; unit: PathUnit }) {
  const p = usePalette();
  const open = useOpenChest(courseId);
  const [reward, setReward] = useState<ChestReward | null>(null);
  if (!unit.chest) return null;
  return (
    <View style={styles.box}>
      <Icon
        name="chest"
        size={48}
        color={unit.chest === 'READY' ? p.primary : p.fgSubtle}
        weight={unit.chest === 'OPENED' ? 'regular' : 'fill'}
      />
      {unit.chest === 'READY' ? (
        <Button
          label="Mở rương"
          accessibilityLabel={`Mở rương ${unit.title}`}
          size="sm"
          loading={open.isPending}
          onPress={() => open.mutate(unit.id, { onSuccess: setReward })}
        />
      ) : (
        <Txt variant="caption" tone="subtle">
          {unit.chest === 'OPENED'
            ? 'Đã mở rương'
            : `Còn ${unit.lessonCount - unit.completedCount} bài để mở rương`}
        </Txt>
      )}
      {open.error && (
        <InlineError>{errorText(open.error, 'Không mở được rương, vui lòng thử lại.')}</InlineError>
      )}
      <Sheet open={reward !== null} onClose={() => setReward(null)} title="Quà trong rương">
        <View style={styles.box}>
          <Mascot state="celebrate" size={96} />
          <Txt variant="title">{reward ? rewardText(reward) : ''}</Txt>
        </View>
        <Button label="Nhận" fullWidth onPress={() => setReward(null)} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', gap: space.sm } });
