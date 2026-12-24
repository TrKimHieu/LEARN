import { Pressable, StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { Icon } from './icon';
import { Card, Divider } from './surface';
import { Txt } from './text';

/** Danh sách chọn một. Mục đang chọn có dấu tích. */
export function ChoiceList<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const p = usePalette();
  return (
    <View role="radiogroup" aria-label={label}>
      <Card padded={false}>
        {options.map((o, i) => (
          <View key={o.value}>
            {i > 0 && <Divider />}
            <Pressable
              role="radio"
              aria-checked={value === o.value}
              accessibilityLabel={o.label}
              disabled={disabled}
              onPress={() => onChange(o.value)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.muted }]}
            >
              <Txt variant={value === o.value ? 'smallStrong' : 'small'} style={{ flex: 1 }}>
                {o.label}
              </Txt>
              {value === o.value && <Icon name="check" size={18} color={p.primary} />}
            </Pressable>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 52,
  },
});
