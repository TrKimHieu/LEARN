import type { UserPrefs } from '@learn/contracts';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, InlineError, Sheet, StatChip, Txt } from '@/components/ui';
import { HeartsChip } from '@/features/game/components/hearts-chip';
import { useProgressOverview } from '@/features/learning/learning-api';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

// Khớp MAX_FREEZES / FREEZE_EVERY_DAYS ở apps/api/src/core/srs/streak.ts (spec G6: hardcode hằng G5).
const MAX_FREEZES = 2;
const FREEZE_EVERY_DAYS = 7;
const GOALS: UserPrefs['dailyGoalMinutes'][] = [5, 10, 15, 20];

/** Đầu tab Tiến độ: chuỗi (chạm mở giải thích), lượt giữ chuỗi, mục tiêu mỗi ngày. */
export function StreakGoal() {
  const overview = useProgressOverview();
  const [streakOpen, setStreakOpen] = useState(false);
  const streak = overview.data?.activeStreak ?? 0;
  const freezes = overview.data?.streakFreezes ?? 0;

  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <HeartsChip />
        {/* Người mới: "0 ngày" chỉ làm nản, như màn Học. */}
        {streak > 0 && (
          <StatChip
            icon="flame"
            value={`${streak} ngày liên tiếp`}
            label={`Chuỗi ${streak} ngày học. Xem chi tiết`}
            onPress={() => setStreakOpen(true)}
          />
        )}
        {freezes > 0 && (
          <StatChip
            icon="snowflake"
            value={`${freezes} ngày nghỉ`}
            label={`Còn ${freezes} ngày được nghỉ mà không mất chuỗi`}
          />
        )}
      </View>

      <GoalCard />

      <Sheet
        open={streakOpen}
        onClose={() => setStreakOpen(false)}
        title={`Chuỗi ${streak} ngày học`}
      >
        <Txt>Nộp bài, ôn câu hỏi hoặc lật thẻ đều giữ chuỗi.</Txt>
        <Txt>{`Ngày nghỉ: ${freezes}/${MAX_FREEZES}. Cứ ${FREEZE_EVERY_DAYS} ngày liên tiếp được thêm 1.`}</Txt>
      </Sheet>
    </View>
  );
}

/** Mục tiêu phút mỗi ngày và tiến độ hôm nay. */
export function GoalCard() {
  const p = usePalette();
  const overview = useProgressOverview();
  const prefs = usePrefs();
  const patch = usePatchPrefs();
  const goal = prefs.data?.dailyGoalMinutes;
  const minutes = overview.data?.minutesToday ?? 0;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <Txt variant="heading">Mục tiêu mỗi ngày</Txt>
        {goal != null && (
          <View style={{ gap: space.xs }}>
            <Txt variant="small" tone="subtle">
              {minutes >= goal
                ? `Đã đạt mục tiêu hôm nay: ${minutes} phút`
                : `Hôm nay ${minutes}/${goal} phút`}
            </Txt>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Đã học ${minutes} trên ${goal} phút hôm nay`}
              style={[styles.bar, { backgroundColor: p.line }]}
            >
              <View
                style={[
                  styles.bar,
                  {
                    width: `${Math.min(100, (minutes / goal) * 100)}%`,
                    backgroundColor: p.primary,
                  },
                ]}
              />
            </View>
          </View>
        )}
        <View style={styles.row} accessibilityRole="radiogroup">
          {GOALS.map((m) => {
            const on = m === goal;
            return (
              <Pressable
                key={m}
                onPress={() => patch.mutate({ dailyGoalMinutes: m })}
                disabled={!prefs.data}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${m} phút mỗi ngày`}
                style={[
                  styles.goal,
                  {
                    borderColor: on ? p.primary : p.line,
                    backgroundColor: on ? p.brandSoft : p.panel,
                  },
                ]}
              >
                <Txt variant="bodyStrong" style={{ color: on ? p.primary : p.fg }}>
                  {m}
                </Txt>
                <Txt variant="caption" tone="subtle">
                  phút
                </Txt>
              </Pressable>
            );
          })}
        </View>
        {patch.isError && <InlineError>Không lưu được mục tiêu, vui lòng thử lại.</InlineError>}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  bar: { height: 8, borderRadius: radius.pill },
  goal: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: radius.control,
  },
});
