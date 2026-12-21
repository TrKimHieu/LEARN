import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import type { BannerUnit } from '@/features/learning/path/path-logic';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/** Banner chương dính đầu màn Học (G7 §5.1); chạm để mở danh sách chương. `status` thay dòng phụ. */
export function UnitBanner({
  unit,
  onOpen,
  onGuide,
  status,
}: {
  unit: BannerUnit;
  onOpen?: () => void;
  onGuide?: () => void;
  status?: string;
}) {
  const p = usePalette();
  return (
    <View
      style={[styles.box, { backgroundColor: p.primary, borderBottomColor: p.primaryEdge }]}
      accessibilityRole="summary"
    >
      <Pressable
        onPress={onOpen}
        disabled={!onOpen}
        accessibilityRole={onOpen ? 'button' : undefined}
        accessibilityLabel={
          onOpen ? `Chương ${unit.unitIndex}: ${unit.title}. Xem các chương` : undefined
        }
        style={{ flex: 1, gap: 2 }}
      >
        <Txt variant="caption" style={{ color: p.primaryFg, opacity: 0.85 }}>
          {status ??
            `${unit.title === `Chương ${unit.unitIndex}` ? '' : `Chương ${unit.unitIndex} · `}Bài ${unit.lessonIndex}/${unit.lessonCount} trong chương`}
        </Txt>
        <View style={styles.title}>
          <Txt variant="heading" numberOfLines={2} style={{ color: p.primaryFg, flexShrink: 1 }}>
            {unit.title}
          </Txt>
          {onOpen && <Icon name="chevron-down" size={18} color={p.primaryFg} />}
        </View>
      </Pressable>
      {onGuide && (
        <Pressable
          onPress={onGuide}
          accessibilityRole="button"
          accessibilityLabel={`Tóm tắt: ${unit.title}`}
          hitSlop={8}
          style={[styles.guide, { borderLeftColor: p.primaryFg }]}
        >
          <Icon name="book" size={24} color={p.primaryFg} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.card,
    borderBottomWidth: 4,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  guide: {
    paddingLeft: space.md,
    borderLeftWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
    justifyContent: 'center',
  },
});
