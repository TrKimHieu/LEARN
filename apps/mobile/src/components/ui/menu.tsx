import { Children, Fragment } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

/** Một nhóm dòng trong bảng ⋯ (đặt trong `Sheet` không tiêu đề). Con `false`/`null` được bỏ qua. */
export function MenuGroup({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const p = usePalette();
  const items = Children.toArray(children);
  if (items.length === 0) return null;
  return (
    <View style={[styles.group, { backgroundColor: p.panel, borderColor: p.line }, style]}>
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && <View testID="menu-line" style={[styles.line, { backgroundColor: p.line }]} />}
          {item}
        </Fragment>
      ))}
    </View>
  );
}

/** Một dòng: icon bên trái, chữ bên phải. `tone="bad"` cho việc xoá, rời đi. */
export function MenuItem({
  icon,
  label,
  onPress,
  tone,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'bad';
  disabled?: boolean;
}) {
  const p = usePalette();
  const color = tone === 'bad' ? p.bad : p.fg;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.item,
        pressed && { backgroundColor: p.muted },
        disabled && { opacity: 0.4 },
      ]}
    >
      <Icon name={icon} size={22} color={color} />
      <Txt style={{ flex: 1, color }}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  line: { height: StyleSheet.hairlineWidth },
  item: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
});
