import type { UserPrefs } from '@learn/contracts';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, InlineError, Sheet, StatChip, Txt, type IconName } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { useProgressOverview } from '@/features/learning/learning-api';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { useSubscription } from '@/features/settings/subscription-api';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const GOALS: UserPrefs['dailyGoalMinutes'][] = [5, 10, 15, 20];
// Khớp MAX_FREEZES / FREEZE_EVERY_DAYS ở apps/api/src/core/srs/streak.ts (spec G6: hardcode hằng G5).
const MAX_FREEZES = 2;
const FREEZE_EVERY_DAYS = 7;

const PLAN_NAME: Record<string, string> = { FREE: 'Free', PRO: 'Pro', TEAM: 'Team' };

const LINKS: { label: string; icon: IconName; href: Href }[] = [
  { label: 'Thông báo', icon: 'bell', href: '/notifications' as Href },
  { label: 'Cài đặt và tài khoản', icon: 'settings', href: routes.settings },
];

const ADMIN_LINK = { label: 'Quản trị', icon: 'shield' as IconName, href: routes.admin };

/** Màn Hồ sơ (avatar đầu tab Học): tên, gói, lối vào thông báo/cài đặt/quản trị. */
export function MeCard() {
  const p = usePalette();
  // Server vẫn chặn thật bằng RolesGuard; đây chỉ ẩn lối vào.
  const user = useAuth().user;
  const plan = useSubscription().data?.planCode;
  const planLabel = plan ? (PLAN_NAME[plan] ?? plan) : null;
  const links = user?.role === 'ADMIN' ? [...LINKS, ADMIN_LINK] : LINKS;

  return (
    <View style={{ gap: space.md }}>
      <Card>
        <View style={[styles.row, { alignItems: 'center' }]}>
          <View style={[styles.avatar, { backgroundColor: p.brandSoft }]}>
            <Icon name="user" size={24} color={p.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="heading" numberOfLines={1}>
              {user?.displayName ?? ''}
            </Txt>
            {planLabel && (
              <Pressable
                onPress={() => router.push(routes.pricing)}
                accessibilityRole="button"
                accessibilityLabel={`Gói ${planLabel}. Nâng cấp`}
                hitSlop={8}
              >
                <Txt variant="small" style={{ color: p.primary }}>
                  {`Gói ${planLabel} · Nâng cấp ›`}
                </Txt>
              </Pressable>
            )}
          </View>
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
    </View>
  );
}

/** Đầu tab Tiến độ: chuỗi (chạm mở giải thích), lượt giữ chuỗi, mục tiêu mỗi ngày. */
export function StreakGoal() {
  const p = usePalette();
  const overview = useProgressOverview();
  const prefs = usePrefs();
  const patch = usePatchPrefs();
  const [streakOpen, setStreakOpen] = useState(false);
  const streak = overview.data?.activeStreak ?? 0;
  const freezes = overview.data?.streakFreezes ?? 0;
  const goal = prefs.data?.dailyGoalMinutes;
  const minutes = overview.data?.minutesToday ?? 0;

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.row}>
        <StatChip
          icon="flame"
          value={`${streak} ngày liên tiếp`}
          label={`Chuỗi ${streak} ngày học. Xem chi tiết`}
          onPress={() => setStreakOpen(true)}
        />
        {freezes > 0 && (
          <StatChip
            icon="snowflake"
            value={`${freezes} ngày nghỉ`}
            label={`Còn ${freezes} ngày được nghỉ mà không mất chuỗi`}
          />
        )}
      </View>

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

      <Sheet
        open={streakOpen}
        onClose={() => setStreakOpen(false)}
        title={`Chuỗi ${streak} ngày học`}
      >
        <Txt>Học mỗi ngày để giữ chuỗi: nộp một bài tập, ôn câu hỏi hoặc lật thẻ đều tính.</Txt>
        <Txt>
          {`Còn ${freezes} ngày được nghỉ mà không mất chuỗi (tối đa ${MAX_FREEZES}). Lỡ một ngày thì tự dùng một ngày nghỉ. Cứ học đủ ${FREEZE_EVERY_DAYS} ngày liên tiếp bạn được thêm một ngày nghỉ.`}
        </Txt>
      </Sheet>
    </View>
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
