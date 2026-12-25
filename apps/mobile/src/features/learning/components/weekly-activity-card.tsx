import type { StudyStats } from '@learn/contracts';
import { StyleSheet, View } from 'react-native';
import { Card, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { tr } from '@/i18n';

const DAY_LABEL = [tr('CN'), tr('T2'), tr('T3'), tr('T4'), tr('T5'), tr('T6'), tr('T7')];
/** `day` là ngày địa phương dạng YYYY-MM-DD: đọc theo UTC để không lệch thứ. */
const weekday = (day: string) => DAY_LABEL[new Date(`${day}T00:00:00Z`).getUTCDay()]!;

function compare(total: number, previous: number | undefined): string | null {
  if (!previous) return null;
  if (total === previous) return tr('Bằng 7 ngày trước đó');
  const diff = Math.abs(total - previous);
  return total > previous
    ? tr('Hơn 7 ngày trước đó {0} phút', diff)
    : tr('Kém 7 ngày trước đó {0} phút', diff);
}

/** Phút học 7 ngày gần nhất. Đỉnh khung luôn cao hơn mục tiêu nên học ít thì cột thấp thật. */
export function WeeklyActivityCard({
  days,
  previousMinutes,
  goal,
}: {
  days: StudyStats['days'];
  previousMinutes?: number;
  goal?: number;
}) {
  const p = usePalette();
  const total = days.reduce((n, d) => n + d.minutes, 0);
  const top = Math.max(1, (goal ?? 0) * 1.25, ...days.map((d) => d.minutes * 1.15));
  const versus = compare(total, previousMinutes);
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Txt variant="heading">{tr('{0} phút học', total)}</Txt>
        {versus && (
          <Txt variant="caption" tone="subtle">
            {versus}
          </Txt>
        )}
      </View>
      <View>
        <View style={styles.chart}>
          {days.map((d) => (
            <View
              key={d.day}
              accessible
              accessibilityLabel={tr('{0}: {1} phút', weekday(d.day), d.minutes)}
              style={styles.column}
            >
              {d.minutes > 0 && (
                <>
                  <Txt variant="caption">{d.minutes}</Txt>
                  <View
                    testID={`bar-${d.day}`}
                    style={{
                      width: '100%',
                      height: `${(d.minutes / top) * 100}%`,
                      minHeight: 4,
                      borderRadius: radius.control / 2,
                      backgroundColor: goal && d.minutes >= goal ? p.ok : p.primary,
                    }}
                  />
                </>
              )}
            </View>
          ))}
          {goal != null && (
            <View
              pointerEvents="none"
              style={[styles.goal, { bottom: `${(goal / top) * 100}%`, borderColor: p.lineStrong }]}
            >
              <Txt variant="caption" tone="subtle" style={styles.goalText}>
                {tr('{0} phút', goal)}
              </Txt>
            </View>
          )}
        </View>
        <View style={[styles.labels, { borderColor: p.line }]}>
          {days.map((d, i) => (
            <Txt
              key={d.day}
              variant="caption"
              tone={i === days.length - 1 ? 'fg' : 'subtle'}
              style={{ flex: 1, textAlign: 'center' }}
            >
              {weekday(d.day)}
            </Txt>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', gap: space.md, height: 140 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed' },
  goalText: { position: 'absolute', left: 0, bottom: 2 },
  labels: {
    flexDirection: 'row',
    gap: space.md,
    paddingTop: space.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
