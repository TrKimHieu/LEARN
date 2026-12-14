import type { UserPrefs } from '@learn/contracts';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, InlineError, Sheet, StatChip, Txt, type IconName } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useProgressOverview } from '@/features/learning/learning-api';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const GOALS: UserPrefs['dailyGoalMinutes'][] = [5, 10, 15, 20];
// Khớp MAX_FREEZES / FREEZE_EVERY_DAYS ở apps/api/src/core/srs/streak.ts (spec G6: hardcode hằng G5).
const MAX_FREEZES = 2;
const FREEZE_EVERY_DAYS = 7;

const LINKS: { label: string; icon: IconName; href: Href }[] = [
  { label: 'Thông báo', icon: 'bell', href: '/notifications' as Href },
  { label: 'Pomodoro', icon: 'clock', href: routes.focus() },
  { label: 'Bạn học', icon: 'users', href: routes.friends },
  { label: 'Bảng giá', icon: 'star', href: routes.pricing },
  { label: 'Cài đặt và tài khoản', icon: 'settings', href: routes.settings },
];

const ADMIN_LINK = { label: 'Quản trị', icon: 'shield' as IconName, href: routes.admin };

/** Đầu tab Tôi (spec G6): chuỗi + sheet giải thích, mục tiêu mỗi ngày, lối vào cài đặt/thông báo. */
export function MeCard() {
  const p = usePalette();
  const overview = useProgressOverview();
  const prefs = usePrefs();
  const patch = usePatchPrefs();
  const [streakOpen, setStreakOpen] = useState(false);
  // Server vẫn chặn thật bằng RolesGuard; đây chỉ ẩn lối vào.
  const links = useAuth().user?.role === 'ADMIN' ? [...LINKS, ADMIN_LINK] : LINKS;
  const streak = overview.data?.activeStreak ?? 0;
  const freezes = overview.data?.streakFreezes ?? 0;
  const goal = prefs.data?.dailyGoalMinutes;

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.row}>
        <StatChip
          icon="flame"
          value={streak}
          label={`Chuỗi ${streak} ngày học. Xem chi tiết`}
          onPress={() => setStreakOpen(true)}
        />
        <StatChip icon="snowflake" value={freezes} label={`Còn ${freezes} lượt giữ chuỗi`} />
      </View>

      <Card>
        <View style={{ gap: space.sm }}>
          <Txt variant="heading">Mục tiêu mỗi ngày</Txt>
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

      <Card>
        <View style={{ gap: space.xs }}>
          {links.map((l) => (
            <Pressable
              key={l.label}
              onPress={() => router.push(l.href)}
              accessibilityRole="button"
              accessibilityLabel={l.label}
              style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Icon name={l.icon} size={22} color={p.primary} />
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {l.label}
              </Txt>
              <Icon name="chevron-right" size={18} color={p.fgSubtle} />
            </Pressable>
          ))}
        </View>
      </Card>

      <Sheet
        open={streakOpen}
        onClose={() => setStreakOpen(false)}
        title={`Chuỗi ${streak} ngày học`}
      >
        <Txt>Học mỗi ngày để giữ chuỗi: nộp một bài tập, ôn câu hỏi hoặc lật thẻ đều tính.</Txt>
        <Txt>
          {`Còn ${freezes} lượt giữ chuỗi (tối đa ${MAX_FREEZES}). Lỡ một ngày thì một lượt tự lấp ngày đó. Cứ đủ ${FREEZE_EVERY_DAYS} ngày liên tiếp bạn được thêm một lượt.`}
        </Txt>
      </Sheet>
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
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
