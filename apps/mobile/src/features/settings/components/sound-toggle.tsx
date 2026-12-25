import { Switch, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import { playFeedback, setSoundOn, useSoundOn } from '@/lib/feedback';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Hàng "Âm thanh khi học" (đặt trong `Card`). Bật thì phát thử ngay một tiếng. */
export function SoundToggle() {
  const p = usePalette();
  const on = useSoundOn();
  return (
    <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Icon name="speaker" size={22} color={p.fg} />
      <Txt variant="bodyStrong" style={{ flex: 1 }}>
        {tr('Âm thanh khi học')}
      </Txt>
      <Switch
        value={on}
        onValueChange={(v) => {
          setSoundOn(v);
          if (v) playFeedback('correct');
        }}
        accessibilityLabel={tr('Âm thanh khi học')}
        trackColor={{ false: p.track, true: p.primary }}
        thumbColor="#ffffff"
      />
    </View>
  );
}
