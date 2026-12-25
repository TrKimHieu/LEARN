import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import type { BannerUnit } from '@/features/learning/path/path-logic';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Banner chương dính đầu màn Học (G7 §5.1); chạm để mở danh sách chương. `status` thay dòng phụ. */
export function UnitBanner({
  unit,
  onOpen,
  onGuide,
  status,
  compact = false,
}: {
  unit: BannerUnit;
  onOpen?: () => void;
  onGuide?: () => void;
  status?: string;
  /** Đứng chung hàng với thanh trên khi màn thấp. */
  compact?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      style={[styles.shell, compact && { flex: 1 }, { backgroundColor: p.primaryEdge }]}
      accessibilityRole="summary"
    >
      <View style={[styles.box, { backgroundColor: p.primary }]}>
        <Pressable
          onPress={onOpen}
          disabled={!onOpen}
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityLabel={
            onOpen ? tr('Chương {0}: {1}. Xem các chương', unit.unitIndex, unit.title) : undefined
          }
          style={[styles.main, compact && styles.compact]}
        >
          <Txt variant="smallStrong" style={[styles.over, { color: p.primaryFg }]}>
            {status ??
              (unit.title === tr('Chương {0}', unit.unitIndex)
                ? ''
                : `${tr('Chương {0}', unit.unitIndex)} · `) +
                tr('Bài {0}/{1}', unit.lessonIndex, unit.lessonCount)}
          </Txt>
          <View style={styles.title}>
            <Txt
              variant="heading"
              numberOfLines={compact ? 1 : 2}
              style={{ color: p.primaryFg, flexShrink: 1 }}
            >
              {unit.title}
            </Txt>
            {onOpen && <Icon name="chevron-down" size={18} color={p.primaryFg} />}
          </View>
        </Pressable>
        {onGuide && (
          <Pressable
            onPress={onGuide}
            accessibilityRole="button"
            accessibilityLabel={tr('Tóm tắt: {0}', unit.title)}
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
  compact: { paddingVertical: space.sm },
  over: { textTransform: 'uppercase', opacity: 0.85 },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  guide: {
    width: 64,
    borderLeftWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
