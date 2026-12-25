import type { StudyStats } from '@learn/contracts';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, MenuGroup, SectionTitle, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Đúng từ mức này trở lên thì coi là vững, không cần nhắc ôn. */
const SOLID = 0.8;
const SHOWN = 3;
const rate = (u: StudyStats['units'][number]) => u.correct / u.total;

/** Chương yếu nhất và thuật ngữ hay sai nhất; chạm vào là luyện hoặc đọc lại. */
export function WeakSpots({ stats }: { stats: StudyStats }) {
  const manyCourses = new Set(stats.units.map((u) => u.courseId)).size > 1;
  const units = stats.units
    .filter((u) => u.total > 0 && rate(u) < SOLID)
    .sort((a, b) => rate(a) - rate(b))
    .slice(0, SHOWN);
  const terms = stats.weakConcepts.slice(0, SHOWN);
  if (units.length === 0 && terms.length === 0) return null;
  return (
    <View>
      <SectionTitle title={tr('Cần ôn')} />
      <MenuGroup>
        {units.map((u) => (
          <Row
            key={u.unitId}
            title={u.unitTitle}
            note={manyCourses ? u.courseTitle : undefined}
            value={tr('đúng {0}%', Math.round(rate(u) * 100))}
            href={
              u.practiceLessonId
                ? routes.practice(u.courseId, u.practiceLessonId)
                : routes.course(u.courseId)
            }
          />
        ))}
        {terms.map((c) => (
          <Row
            key={`${c.courseId}:${c.term}`}
            title={c.term}
            note={c.definition}
            value={tr('sai {0} lần', c.wrongCount)}
            href={routes.concepts(c.courseId)}
          />
        ))}
      </MenuGroup>
    </View>
  );
}

function Row({
  title,
  note,
  value,
  href,
}: {
  title: string;
  note?: string;
  value: string;
  href: Href;
}) {
  const p = usePalette();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${value}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.muted }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="smallStrong" numberOfLines={2}>
          {title}
        </Txt>
        {note && (
          <Txt variant="caption" tone="subtle" numberOfLines={2}>
            {note}
          </Txt>
        )}
      </View>
      <Txt variant="caption" tone="subtle">
        {value}
      </Txt>
      <Icon name="chevron-right" size={18} color={p.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
});
