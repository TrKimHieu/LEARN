import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, IconButton, ProgressRing, Sheet, Txt } from '@/components/ui';
import { useProgressOverview } from '@/features/learning/learning-api';
import type { NextUp } from '@/features/learning/path/use-next-up';
import { usePrefs } from '@/features/learning/path/path-api';
import { routes } from '@/lib/routes';
import { todayKey } from '@/lib/today-store';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { GoalPicker } from './goal-picker';
import { StreakCalendar } from './streak-calendar';
import { tr } from '@/i18n';

// Khớp MAX_FREEZES / FREEZE_EVERY_DAYS ở apps/api/src/core/srs/streak.ts (spec G6: hardcode hằng G5).
const MAX_FREEZES = 2;
const FREEZE_EVERY_DAYS = 7;

/** Hôm nay: phút đã học so với mục tiêu, chuỗi ngày, và nút học tiếp. */
export function TodayCard({ next }: { next: NextUp }) {
  const p = usePalette();
  const overview = useProgressOverview().data;
  const goal = usePrefs().data?.dailyGoalMinutes;
  const [sheet, setSheet] = useState<'streak' | 'goal' | null>(null);
  // Chưa tải được thì để gạch: hiện 0 là báo sai rằng chuỗi đã mất.
  const streak = overview?.activeStreak ?? '–';
  const freezes = overview?.streakFreezes ?? '–';
  const minutes = overview?.minutesToday ?? '–';
  const lit = (overview?.lastStudyDay ?? '') >= todayKey();
  const close = () => setSheet(null);
  return (
    <Card style={{ gap: space.lg }}>
      <View style={styles.row}>
        <ProgressRing
          value={overview?.minutesToday ?? 0}
          max={goal ?? 1}
          size={96}
          stroke={10}
          label={tr('Đã học {0} trên {1} phút hôm nay', minutes, goal ?? 0)}
        >
          <Txt variant="title">{minutes}</Txt>
          <Txt variant="caption" tone="subtle">
            {tr('phút')}
          </Txt>
        </ProgressRing>
        <View style={{ flex: 1 }}>
          <Pressable
            onPress={() => setSheet('streak')}
            accessibilityRole="button"
            accessibilityLabel={
              lit || !overview
                ? tr('Chuỗi {0} ngày học. Xem chi tiết', streak)
                : tr('Chuỗi {0} ngày học, hôm nay chưa học. Xem chi tiết', streak)
            }
            style={styles.line}
          >
            <Icon name="flame" size={26} color={lit ? p.flameIcon : p.lineStrong} weight="fill" />
            <Txt variant="heading" style={{ flex: 1 }}>
              {tr('{0} ngày liên tiếp', streak)}
            </Txt>
          </Pressable>
          {goal != null && (
            <View style={styles.line}>
              <Txt variant="small" tone="subtle" style={{ flex: 1 }}>
                {(overview?.minutesToday ?? 0) >= goal
                  ? tr('Đã đạt mục tiêu {0} phút', goal)
                  : tr('Mục tiêu {0} phút', goal)}
              </Txt>
              <IconButton
                icon="edit"
                label={tr('Đổi mục tiêu {0} phút mỗi ngày', goal)}
                onPress={() => setSheet('goal')}
              />
            </View>
          )}
        </View>
      </View>
      {next.ready && (
        <Button
          label={next.empty ? tr('Thêm tài liệu') : next.finished ? tr('Ôn lại') : tr('Học tiếp')}
          size="lg"
          fullWidth
          onPress={() => router.push(next.empty ? routes.newCourse : next.lesson)}
        />
      )}

      <Sheet open={sheet === 'streak'} onClose={close} title={tr('Chuỗi {0} ngày học', streak)}>
        <StreakCalendar />
        <Txt>{tr('Nộp bài, ôn câu hỏi hoặc lật thẻ đều giữ chuỗi.')}</Txt>
        <View style={styles.line}>
          <Icon name="snowflake" size={20} color={p.fg} />
          <Txt style={{ flex: 1 }}>
            {tr(
              'Ngày nghỉ: {0}/{1}. Cứ {2} ngày liên tiếp được thêm 1.',
              freezes,
              MAX_FREEZES,
              FREEZE_EVERY_DAYS,
            )}
          </Txt>
        </View>
      </Sheet>
      <Sheet open={sheet === 'goal'} onClose={close} title={tr('Mục tiêu mỗi ngày')}>
        <GoalPicker onPicked={close} />
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
});
