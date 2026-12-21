import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import type { BannerUnit } from '@/features/learning/path/path-logic';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/** Banner chương đang học ở đầu màn Học (G7 §5.1). `status` thay dòng phụ khi đang nhập tài liệu. */
export function UnitBanner({
  unit,
  onGuide,
  status,
}: {
  unit: BannerUnit;
  onGuide?: () => void;
  status?: string;
}) {
  const p = usePalette();
  return (
    <View
      style={[styles.box, { backgroundColor: p.primary, borderBottomColor: p.primaryEdge }]}
      accessibilityRole="summary"
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="caption" style={{ color: p.primaryFg, opacity: 0.85 }}>
          {status ??
            `${unit.title === `Chương ${unit.unitIndex}` ? '' : `Chương ${unit.unitIndex} · `}Bài ${unit.lessonIndex}/${unit.lessonCount} trong chương`}
        </Txt>
        <Txt variant="heading" numberOfLines={2} style={{ color: p.primaryFg }}>
          {unit.title}
        </Txt>
      </View>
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
  guide: {
    paddingLeft: space.md,
    borderLeftWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
    justifyContent: 'center',
  },
});
