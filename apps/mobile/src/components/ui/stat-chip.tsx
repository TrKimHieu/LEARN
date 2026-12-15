import { Pressable, StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

/** Chip trạng thái nhỏ ở đầu màn (chuỗi, freeze): nền panel, icon đơn sắc, không emoji. */
export function StatChip({
  icon,
  value,
  label,
  onPress,
}: {
  icon: IconName;
  value: string | number;
  label: string;
  onPress?: () => void;
}) {
  const p = usePalette();
  const body = (
    <View style={[styles.chip, { backgroundColor: p.panel, borderColor: p.line }]}>
      <Icon name={icon} size={16} color={p.fg} weight="fill" />
      <Txt variant="smallStrong">{value}</Txt>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}>
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 2,
    borderRadius: radius.control,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
});
