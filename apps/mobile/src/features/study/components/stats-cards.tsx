import type { StudyStats } from '@learn/contracts';
import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, SectionTitle, Txt } from '@/components/ui';
import { space } from '@/theme/tokens';

/** Bài đã thuộc, tỉ lệ đúng theo chương, thuật ngữ hay sai (spec §4 6.3). */
export function StatsCards({ stats }: { stats: StudyStats }) {
  const courses = new Set(stats.units.map((u) => u.courseId));
  return (
    <>
      {stats.masteredLessons > 0 && (
        <Card>
          <Txt variant="heading">{`${stats.masteredLessons} bài đã thuộc`}</Txt>
        </Card>
      )}
      {stats.units.length > 0 && (
        <View>
          <SectionTitle title="Tỉ lệ đúng theo chương" />
          <Card style={{ gap: space.md }}>
            {stats.units.map((u) => (
              <View key={u.unitId} style={{ gap: space.xs }}>
                <View style={styles.row}>
                  <Txt variant="small" style={{ flex: 1 }} numberOfLines={2}>
                    {courses.size > 1 ? `${u.courseTitle} · ${u.unitTitle}` : u.unitTitle}
                  </Txt>
                  <Txt variant="smallStrong">{`${Math.round((u.correct / u.total) * 100)}%`}</Txt>
                </View>
                <ProgressBar
                  value={u.correct}
                  max={u.total}
                  label={`${u.unitTitle}: đúng ${u.correct} trên ${u.total} câu`}
                />
              </View>
            ))}
          </Card>
        </View>
      )}
      {stats.weakConcepts.length > 0 && (
        <View>
          <SectionTitle title="Thuật ngữ hay sai" />
          <Card style={{ gap: space.md }}>
            {stats.weakConcepts.map((c) => (
              <View key={`${c.courseId}:${c.term}`} style={{ gap: 2 }}>
                <View style={styles.row}>
                  <Txt variant="smallStrong" style={{ flex: 1 }}>
                    {c.term}
                  </Txt>
                  <Txt variant="caption" tone="subtle">{`sai ${c.wrongCount} lần`}</Txt>
                </View>
                <Txt variant="small" tone="subtle">
                  {c.definition}
                </Txt>
              </View>
            ))}
          </Card>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
