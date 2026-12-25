import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  Card,
  ErrorState,
  MenuGroup,
  MenuItem,
  ProgressBar,
  Screen,
  SectionTitle,
  Skeleton,
  Txt,
} from '@/components/ui';
import { QuestsCard } from '@/features/game/components/quests-card';
import { WeeklyActivityCard } from '@/features/learning/components/weekly-activity-card';
import { useProgressOverview } from '@/features/learning/learning-api';
import { usePrefs } from '@/features/learning/path/path-api';
import { useNextUp } from '@/features/learning/path/use-next-up';
import { TodayCard } from '@/features/me/today-card';
import { WeakSpots } from '@/features/study/components/weak-spots';
import { useStudyStats } from '@/features/study/study-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { useLayout } from '@/theme/layout';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Tab Tiến độ: hôm nay, nhiệm vụ, tuần này, chỗ cần ôn. Tiến độ theo khoá ở tab Khoá. */
export default function ProgressScreen() {
  const client = useQueryClient();
  const next = useNextUp();
  // Màn rộng: việc hôm nay bên này, số liệu bên kia.
  const { columns } = useLayout();
  const wide = columns > 1 && !next.empty;
  const stats = useStudyStats();
  const goal = usePrefs().data?.dailyGoalMinutes;
  const totalLessons = useProgressOverview().data?.totalLessons ?? 0;

  return (
    <Screen
      topInset
      onRefresh={() =>
        Promise.all(
          [['progress'], ['courses']].map((queryKey) => client.invalidateQueries({ queryKey })),
        )
      }
    >
      <View style={wide ? styles.columns : styles.column}>
        <View style={[styles.column, wide && styles.half]}>
          <TodayCard next={next} />
          {!next.empty && <QuestsCard next={next} />}
        </View>
        <View style={[styles.column, wide && styles.half]}>
          {stats.isLoading && <Skeleton height={240} />}
          {stats.isError && !stats.data && (
            <ErrorState
              title={tr('Không tải được thống kê')}
              description={errorText(stats.error, tr('Vui lòng thử lại.'))}
              detail={errorDetail(stats.error)}
              onRetry={() => void stats.refetch()}
            />
          )}
          {stats.data && !next.empty && (
            <>
              <View>
                <SectionTitle title={tr('7 ngày qua')} />
                <View style={{ gap: space.md }}>
                  <WeeklyActivityCard
                    days={stats.data.days}
                    previousMinutes={stats.data.previousMinutes}
                    goal={goal}
                  />
                  {totalLessons > 0 && (
                    <Card style={{ gap: space.sm }}>
                      <Txt variant="smallStrong">
                        {tr('Đã thuộc {0}/{1} bài', stats.data.masteredLessons, totalLessons)}
                      </Txt>
                      <ProgressBar
                        value={stats.data.masteredLessons}
                        max={totalLessons}
                        height={8}
                      />
                    </Card>
                  )}
                </View>
              </View>
              <WeakSpots stats={stats.data} />
              <MenuGroup>
                <MenuItem
                  icon="clock"
                  label={tr('Lịch sử làm bài')}
                  onPress={() => router.push(routes.history)}
                />
              </MenuGroup>
            </>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  column: { gap: space.xl },
  half: { flex: 1, minWidth: 0 },
});
