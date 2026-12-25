import { Pressable, StyleSheet, View } from 'react-native';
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
      {/* Tự vẽ thay cho Switch: công tắc của iOS và Android khác hẳn nhau về cỡ và hình. */}
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={tr('Âm thanh khi học')}
        hitSlop={10}
        onPress={() => {
          setSoundOn(!on);
          if (!on) playFeedback('correct');
        }}
        style={[
          styles.track,
          {
            backgroundColor: on ? p.primary : p.lineStrong,
            alignItems: on ? 'flex-end' : 'flex-start',
          },
        ]}
      >
        <View style={styles.thumb} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 48, height: 28, borderRadius: 14, padding: 3 },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#ffffff' },
});
