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
          label={`Đã học ${minutes} trên ${goal ?? 0} phút hôm nay`}
        >
          <Txt variant="title">{minutes}</Txt>
          <Txt variant="caption" tone="subtle">
            phút
          </Txt>
        </ProgressRing>
        <View style={{ flex: 1 }}>
          <Pressable
            onPress={() => setSheet('streak')}
            accessibilityRole="button"
            accessibilityLabel={`Chuỗi ${streak} ngày học${lit || !overview ? '' : ', hôm nay chưa học'}. Xem chi tiết`}
            style={styles.line}
          >
            <Icon name="flame" size={26} color={lit ? p.flameIcon : p.lineStrong} weight="fill" />
            <Txt variant="heading" style={{ flex: 1 }}>{`${streak} ngày liên tiếp`}</Txt>
          </Pressable>
          {goal != null && (
            <View style={styles.line}>
              <Txt variant="small" tone="subtle" style={{ flex: 1 }}>
                {(overview?.minutesToday ?? 0) >= goal
                  ? `Đã đạt mục tiêu ${goal} phút`
                  : `Mục tiêu ${goal} phút`}
              </Txt>
              <IconButton
                icon="edit"
                label={`Đổi mục tiêu ${goal} phút mỗi ngày`}
                onPress={() => setSheet('goal')}
              />
            </View>
          )}
        </View>
      </View>
      {next.ready && (
        <Button
          label={next.empty ? 'Thêm tài liệu' : next.finished ? 'Ôn lại' : 'Học tiếp'}
          size="lg"
          fullWidth
          onPress={() => router.push(next.empty ? routes.newCourse : next.lesson)}
        />
      )}

      <Sheet open={sheet === 'streak'} onClose={close} title={`Chuỗi ${streak} ngày học`}>
        <StreakCalendar />
        <Txt>Nộp bài, ôn câu hỏi hoặc lật thẻ đều giữ chuỗi.</Txt>
        <View style={styles.line}>
          <Icon name="snowflake" size={20} color={p.fg} />
          <Txt style={{ flex: 1 }}>
            {`Ngày nghỉ: ${freezes}/${MAX_FREEZES}. Cứ ${FREEZE_EVERY_DAYS} ngày liên tiếp được thêm 1.`}
          </Txt>
        </View>
      </Sheet>
      <Sheet open={sheet === 'goal'} onClose={close} title="Mục tiêu mỗi ngày">
        <GoalPicker onPicked={close} />
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
});
