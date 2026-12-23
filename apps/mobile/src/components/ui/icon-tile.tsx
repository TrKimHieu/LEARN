import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

/** Hàng ô chọn nằm ngang, chia đều bề ngang. */
export function TileRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** Ô chọn: icon trên, nhãn ngắn dưới. `label` đầy đủ cho trình đọc màn hình nếu khác `text`. */
export function IconTile({
  icon,
  text,
  label = text,
  onPress,
  active = false,
  busy = false,
  disabled = false,
}: {
  icon: IconName;
  text: string;
  label?: string;
  onPress: () => void;
  /** Đang bật. */
  active?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  const p = usePalette();
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy, selected: active }}
      style={({ pressed }) => [
        styles.tile,
        {
          borderColor: active ? p.primary : p.line,
          backgroundColor: active || pressed ? p.brandSoft : p.panel,
        },
        disabled && !busy && { opacity: 0.5 },
      ]}
    >
      <View style={styles.icon}>
        {busy ? (
          <ActivityIndicator color={p.fg} />
        ) : (
          <Icon name={icon} size={28} color={active ? p.primary : p.fg} />
        )}
      </View>
      <Txt variant="smallStrong" numberOfLines={1} style={{ textAlign: 'center' }}>
        {text}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.xs,
    borderWidth: 2,
    borderRadius: radius.card,
  },
  icon: { height: 32, justifyContent: 'center' },
});
