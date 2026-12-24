import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

type Variant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'ok' | 'bad';
type Size = 'sm' | 'md' | 'lg';

/** Lưới 4: `pad` là lề hai bên, `iconPad` là lề phía có icon (hẹp hơn để chữ và icon cân giữa). */
const SIZES = {
  sm: { height: 32, icon: 16, gap: 4, pad: 16, iconPad: 12, padV: 4, text: 'smallStrong' },
  md: { height: 44, icon: 20, gap: 8, pad: 24, iconPad: 20, padV: 8, text: 'bodyStrong' },
  lg: { height: 52, icon: 24, gap: 8, pad: 32, iconPad: 24, padV: 8, text: 'bodyStrong' },
} as const;
/** Nút nhỏ cao 32: nới vùng chạm lên 44. */
const slop = (size: Size) => (size === 'sm' ? 6 : 0);
/** Độ dày gờ đáy của nút nổi, như `0 4px 0 var(--edge)` của web. */
const EDGE = 4;

/**
 * Nút — cùng biến thể với web. `danger`: nền đỏ nhạt, chữ đỏ, viền + gờ đỏ (như web), luôn đi
 * kèm bước xác nhận ở chỗ gọi. `ok`/`bad`: nút đi tiếp trong bảng kết quả đúng/sai. Kích thước theo `SIZES`; vùng chạm
 * luôn ≥ 44 nhờ `hitSlop`.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}) {
  const p = usePalette();
  const dim = SIZES[size];
  const inactive = disabled || loading;
  // Nút giãn hết chỗ thì bề ngang do hàng quyết định: lề rộng chỉ làm nhãn bẻ dòng sớm.
  const stretched = fullWidth || Boolean(style?.flex);
  const reduced = useReducedMotion();

  // Cùng bảng biến thể với web (`buttonClasses`): primary/secondary/danger nổi có gờ, soft/ghost phẳng.
  const solid =
    variant === 'ok'
      ? { face: p.ok, edge: p.okEdge }
      : variant === 'bad'
        ? { face: p.bad, edge: p.badEdge }
        : null;
  const bg = solid
    ? solid.face
    : variant === 'primary'
      ? p.primary
      : variant === 'secondary'
        ? p.panel
        : variant === 'danger'
          ? p.badSoft
          : variant === 'soft'
            ? p.muted
            : 'transparent';
  const bgPressed = solid
    ? solid.face
    : variant === 'primary'
      ? p.primaryPressed
      : variant === 'ghost'
        ? p.muted
        : variant === 'soft'
          ? p.line
          : variant === 'danger'
            ? p.badSoft
            : p.panel2;
  const fg = solid
    ? p.panel
    : variant === 'primary'
      ? p.primaryFg
      : variant === 'danger'
        ? p.bad
        : variant === 'ghost'
          ? p.fgMuted
          : p.fg;
  const border =
    variant === 'secondary' ? p.lineStrong : variant === 'danger' ? p.badLine : 'transparent';
  // Nút "nổi" như web (`.tactile`): gờ màu đậm ở đáy; nhấn thì mặt nút lún xuống phủ gờ.
  const edge = solid
    ? solid.edge
    : variant === 'primary'
      ? p.primaryEdge
      : variant === 'secondary' || variant === 'danger'
        ? border
        : null;
  const sink = edge && !reduced && !inactive;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      hitSlop={slop(size)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={inactive}
      aria-busy={loading}
      style={[
        {
          borderRadius: radius.control,
          marginTop: edge ? EDGE : 0,
          backgroundColor: edge ?? 'transparent',
          opacity: disabled && !loading ? 0.45 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.base,
            {
              minHeight: dim.height,
              paddingVertical: dim.padV,
              paddingLeft: stretched ? space.md : icon ? dim.iconPad : dim.pad,
              paddingRight: stretched ? space.md : iconRight ? dim.iconPad : dim.pad,
              // Mặt nút có gờ phía sau phải đặc, nếu không gờ lộ qua nền trong suốt của `danger`.
              backgroundColor: pressed ? bgPressed : bg,
              borderColor: border,
              borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
              transform: [{ translateY: edge ? (pressed && sink ? 0 : -EDGE) : 0 }],
            },
          ]}
        >
          <View style={[styles.row, { gap: dim.gap }]}>
            {loading ? (
              <ActivityIndicator size="small" color={fg} />
            ) : (
              icon && <Icon name={icon} size={dim.icon} color={fg} />
            )}
            <Txt variant={dim.text} style={{ color: fg, flexShrink: 1, textAlign: 'center' }}>
              {label}
            </Txt>
            {iconRight && !loading && <Icon name={iconRight} size={dim.icon} color={fg} />}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** Nút chỉ có icon — luôn có `accessibilityLabel`. */
export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  size = 'md',
  filled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  size?: Size;
  /** Nút bật/tắt: icon tô đặc khi đang bật. Bỏ trống với nút thường. */
  filled?: boolean;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={slop(size)}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      aria-pressed={filled}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: SIZES[size].height,
          height: SIZES[size].height,
          backgroundColor: pressed ? p.muted : 'transparent',
          opacity: disabled ? 0.3 : 1,
        },
      ]}
    >
      <Icon name={icon} size={SIZES[size].icon} color={p.fg} filled={filled} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
    maxWidth: '100%',
  },
  iconBtn: { borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
