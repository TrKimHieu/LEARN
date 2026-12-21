import type { CoursePath } from '@learn/contracts';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, ProgressBar, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

type Unit = CoursePath['units'][number];

export function unitProgress(u: Unit): string {
  return u.status === 'READY' ? `${u.completedCount}/${u.lessonCount} bài` : 'Chưa có bài';
}

/** Danh sách chương kèm tiến độ; chạm một chương thì lộ trình nhảy tới đó. */
export function UnitList({
  units,
  current,
  onPick,
}: {
  units: readonly Unit[];
  current: number;
  onPick: (index: number) => void;
}) {
  const p = usePalette();
  return (
    <>
      {units.map((u, k) => (
        <Pressable
          key={u.id}
          onPress={() => onPick(k)}
          accessibilityRole="button"
          accessibilityLabel={`Chương ${k + 1}: ${u.title}, ${unitProgress(u)}${k === current ? ', đang học' : ''}`}
          style={({ pressed }) => [
            styles.row,
            {
              borderColor: k === current ? p.primary : p.line,
              backgroundColor: pressed ? p.brandSoft : p.panel,
            },
          ]}
        >
          <View style={styles.head}>
            <Txt variant="bodyStrong" style={{ flex: 1 }}>
              {u.title === `Chương ${k + 1}` ? u.title : `Chương ${k + 1} · ${u.title}`}
            </Txt>
            {k === current && <Badge label="Đang học" />}
          </View>
          <Txt variant="caption" tone="subtle">
            {unitProgress(u)}
          </Txt>
          <ProgressBar
            value={u.completedCount}
            max={Math.max(1, u.lessonCount)}
            height={8}
            label={`Tiến độ ${u.title}`}
          />
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.xs, padding: space.md, borderWidth: 2, borderRadius: radius.control },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
