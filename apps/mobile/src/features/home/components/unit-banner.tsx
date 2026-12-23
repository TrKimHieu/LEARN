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
    <View style={[styles.shell, { backgroundColor: p.primaryEdge }]} accessibilityRole="summary">
      <View style={[styles.box, { backgroundColor: p.primary }]}>
        <Pressable
          onPress={onOpen}
          disabled={!onOpen}
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityLabel={
            onOpen ? `Chương ${unit.unitIndex}: ${unit.title}. Xem các chương` : undefined
          }
          style={styles.main}
        >
          <Txt variant="smallStrong" style={[styles.over, { color: p.primaryFg }]}>
            {status ??
              `${unit.title === `Chương ${unit.unitIndex}` ? '' : `Chương ${unit.unitIndex} · `}Bài ${unit.lessonIndex}/${unit.lessonCount}`}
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
            style={[styles.guide, { borderLeftColor: p.primaryEdge }]}
          >
            <Icon name="book" size={28} color={p.primaryFg} weight="fill" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { borderRadius: radius.card, paddingBottom: 4 },
  box: {
    flexDirection: 'row',
    borderRadius: radius.card,
  },
  main: { flex: 1, gap: 2, padding: space.lg },
  over: { textTransform: 'uppercase', opacity: 0.85 },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  guide: {
    width: 64,
    borderLeftWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
