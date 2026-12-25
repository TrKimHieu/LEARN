import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ErrorState, Icon, IconButton, Skeleton, Txt } from '@/components/ui';
import { useStudyCalendar } from '@/features/study/study-api';
import { errorText } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { radius } from '@/theme/tokens';
import { tr } from '@/i18n';

const WEEKDAYS = [tr('T2'), tr('T3'), tr('T4'), tr('T5'), tr('T6'), tr('T7'), tr('CN')];
const CELL = 40;
const DAY = 34;
/** Máy chủ trả 366 ngày gần nhất: lùi 11 tháng thì tháng nào cũng đủ ngày. */
const MONTHS_BACK = 11;

/** `month` là YYYY-MM, `by` là số tháng cộng thêm. */
function addMonths(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Các ô của một tháng, tuần bắt đầu thứ Hai; `null` là ô trống. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= days ? `${month}-${String(day).padStart(2, '0')}` : null;
  });
}

/** Lịch tháng của chuỗi ngày học: ngày liền nhau nối thành dải màu lửa, ngày nghỉ được lấp là bông tuyết trong dải. */
export function StreakCalendar() {
  const p = usePalette();
  const calendar = useStudyCalendar();
  const [back, setBack] = useState(0);
  if (!calendar.data) {
    if (calendar.isLoading) return <Skeleton height={CELL * 8} />;
    return (
      <ErrorState
        title={tr('Không tải được lịch học')}
        description={errorText(calendar.error, tr('Vui lòng thử lại.'))}
        onRetry={() => void calendar.refetch()}
      />
    );
  }
  const { today } = calendar.data;
  const studied = new Set(calendar.data.studied);
  const frozen = new Set(calendar.data.frozen);
  const month = addMonths(today.slice(0, 7), -back);
  const cells = monthGrid(month);
  const fill = { backgroundColor: p.flameIcon };
  return (
    <View>
      <View style={styles.head}>
        <IconButton
          icon="chevron-left"
          label={tr('Tháng trước')}
          disabled={back >= MONTHS_BACK}
          onPress={() => setBack(back + 1)}
        />
        <Txt variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>
          {tr('Tháng {0}, {1}', Number(month.slice(5)), month.slice(0, 4))}
        </Txt>
        <IconButton
          icon="chevron-right"
          label={tr('Tháng sau')}
          disabled={back === 0}
          onPress={() => setBack(back - 1)}
        />
      </View>
      <View style={styles.grid} importantForAccessibility="no-hide-descendants">
        {WEEKDAYS.map((d) => (
          <View key={d} style={styles.cell}>
            <Txt variant="caption" tone="subtle">
              {d}
            </Txt>
          </View>
        ))}
      </View>
      {/* Giữ chỗ đủ 6 tuần: đổi tháng thì bảng không nhảy. */}
      <View style={[styles.grid, { minHeight: CELL * 6 }]}>
        {cells.map((day, i) => {
          if (!day) return <View key={i} style={styles.cell} />;
          const learned = studied.has(day);
          const rest = !learned && frozen.has(day);
          const kept = (d: string | null | undefined) => !!d && (studied.has(d) || frozen.has(d));
          // Dải ngắt ở cuối tuần và cuối tháng, nơi hàng kết thúc.
          const joinsStart = kept(day) && i % 7 > 0 && kept(cells[i - 1]);
          const joinsEnd = kept(day) && i % 7 < 6 && kept(cells[i + 1]);
          const n = Number(day.slice(8));
          const state = learned
            ? tr('đã học')
            : rest
              ? tr('ngày nghỉ')
              : day >= today
                ? ''
                : tr('không học');
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={[tr('Ngày {0}', n), day === today && tr('hôm nay'), state]
                .filter(Boolean)
                .join(', ')}
              style={styles.cell}
            >
              {/* Hai nửa trong hàng flex: tự đổi bên khi giao diện phải sang trái. */}
              <View testID={`band-${day}`} style={styles.band}>
                <View style={[styles.half, joinsStart && fill]} />
                <View style={[styles.half, joinsEnd && fill]} />
              </View>
              <View
                style={[
                  styles.day,
                  kept(day) && fill,
                  day === today && { borderWidth: 2, borderColor: p.fg },
                ]}
              >
                {rest ? (
                  <Icon name="snowflake" size={18} color={p.blockInk} />
                ) : (
                  <Txt
                    variant={learned ? 'smallStrong' : 'small'}
                    tone={day > today ? 'subtle' : undefined}
                    maxFontSizeMultiplier={1.2}
                    style={learned && { color: p.blockInk }}
                  >
                    {n}
                  </Txt>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' },
  cell: { width: `${100 / 7}%`, height: CELL, alignItems: 'center', justifyContent: 'center' },
  // Chồng lên ô bên cạnh 1 điểm để dải không hở khe khi bề rộng ô bị làm tròn.
  band: {
    position: 'absolute',
    top: (CELL - DAY) / 2,
    left: -1,
    right: -1,
    height: DAY,
    flexDirection: 'row',
  },
  half: { flex: 1 },
  day: {
    width: DAY,
    height: DAY,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
