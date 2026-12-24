import type { UserPrefs } from '@learn/contracts';
import { Pressable, StyleSheet, View } from 'react-native';
import { InlineError, Txt } from '@/components/ui';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const GOALS: UserPrefs['dailyGoalMinutes'][] = [5, 10, 15, 20];

/** Chọn số phút học mỗi ngày. */
export function GoalPicker({ onPicked }: { onPicked?: () => void }) {
  const p = usePalette();
  const prefs = usePrefs();
  const patch = usePatchPrefs();
  const goal = prefs.data?.dailyGoalMinutes;
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.row} accessibilityRole="radiogroup">
        {GOALS.map((m) => {
          const on = m === goal;
          return (
            <Pressable
              key={m}
              onPress={() => patch.mutate({ dailyGoalMinutes: m }, { onSuccess: onPicked })}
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
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  goal: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: radius.control,
  },
});
