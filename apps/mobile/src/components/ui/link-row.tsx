import { Pressable, StyleSheet } from 'react-native';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

/** Một hàng cài đặt: icon, tên, giá trị hiện tại và mũi tên. Đặt trong `Card`. */
export function LinkRow({
  icon,
  label,
  note,
  onPress,
}: {
  icon: IconName;
  label: string;
  note?: string;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}, ${note}` : label}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={22} color={p.fg} />
      <Txt variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Txt>
      {note && (
        <Txt variant="small" tone="subtle">
          {note}
        </Txt>
      )}
      <Icon name="chevron-right" size={18} color={p.fgSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
