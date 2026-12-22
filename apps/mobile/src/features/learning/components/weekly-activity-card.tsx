import type { StudyStats } from '@learn/contracts';
import { View } from 'react-native';
import { Card, Txt } from '@/components/ui';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const DAY_LABEL = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
/** `day` là ngày địa phương dạng YYYY-MM-DD: đọc theo UTC để không lệch thứ. */
const weekday = (day: string) => DAY_LABEL[new Date(`${day}T00:00:00Z`).getUTCDay()]!;

/** Phút học 7 ngày gần nhất. Số in trên cột nên không cần trục. */
export function WeeklyActivityCard({ days }: { days: StudyStats['days'] }) {
  const p = usePalette();
  const total = days.reduce((n, d) => n + d.minutes, 0);
  const max = Math.max(1, ...days.map((d) => d.minutes));
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Txt variant="heading">{`${total} phút học`}</Txt>
          <Txt variant="caption" tone="subtle">
            7 ngày gần nhất
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, height: 140 }}>
          {days.map((d, i) => (
            <View
              key={d.day}
              accessible
              accessibilityLabel={`${weekday(d.day)}: ${d.minutes} phút`}
              style={{ flex: 1, alignItems: 'center', gap: space.xs }}
            >
              <View
                style={{
                  flex: 1,
                  width: '100%',
                  justifyContent: 'flex-end',
                  borderRadius: radius.control,
                  backgroundColor: p.track,
                }}
              >
                {d.minutes > 0 && (
                  <View
                    style={{
                      height: `${Math.max(20, (d.minutes / max) * 100)}%`,
                      borderRadius: radius.control,
                      backgroundColor: p.primary,
                      alignItems: 'center',
                      paddingTop: 4,
                    }}
                  >
                    <Txt variant="caption" style={{ color: p.primaryFg }}>
                      {d.minutes}
                    </Txt>
                  </View>
                )}
              </View>
              <Txt variant="caption" tone={i === days.length - 1 ? 'fg' : 'subtle'}>
                {weekday(d.day)}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}
