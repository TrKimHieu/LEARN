import { router, type Href } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import { Icon, Txt, type IconName } from '@/components/ui';
import { courseCode } from '@/contracts';
import { compactCredits, creditText } from '@/features/credits/credit-text';
import { useCredits } from '@/features/credits/credits-api';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { tr } from '@/i18n';

export type BarCourse = {
  id: string;
  title: string;
  code?: string | null;
  coverImage?: string | null;
};

/**
 * Thanh đầu màn Học: khoá đang học (hình + tên viết tắt), chuỗi ngày, credit, chuông. Mỗi mục chỉ có
 * hình và số ngắn; nghĩa đầy đủ nằm ở nhãn cho trình đọc màn hình.
 */
export const LearnTopBar = memo(function LearnTopBar({
  course,
  streak,
  studiedToday,
  onSwitch,
}: {
  course: BarCourse | undefined;
  /** Chưa tải xong thì bỏ trống. */
  streak: number | undefined;
  studiedToday: boolean;
  onSwitch: () => void;
}) {
  const p = usePalette();
  const balance = useCredits().data?.balance;
  // Máy nhỏ (iPhone SE đời đầu, 320): thu gọn để mã khoá không bị cắt còn "IE…".
  const small = useWindowDimensions().width < 360;
  const cover = small ? 32 : 40;
  return (
    <View style={[styles.bar, small && { gap: space.sm }]}>
      {course ? (
        <Pressable
          onPress={onSwitch}
          accessibilityRole="button"
          accessibilityLabel={tr('Khoá đang học: {0}. Đổi khoá', course.title)}
          style={[styles.item, { flexShrink: 1 }]}
        >
          <CourseCover
            id={course.id}
            title={course.title}
            image={course.coverImage}
            style={{ width: cover, height: cover, borderRadius: radius.control - 4 }}
            initialSize={18}
          />
          <Txt variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
            {course.code ?? courseCode(course.title)}
          </Txt>
          <Icon name="chevron-down" size={16} color={p.fgMuted} />
        </Pressable>
      ) : (
        <View />
      )}
      {streak !== undefined && (
        <Stat
          icon="flame"
          value={String(streak)}
          // Hôm nay chưa giữ chuỗi thì ngọn lửa xám, giữ rồi thì sáng.
          color={studiedToday ? p.flame : p.fgSubtle}
          iconColor={studiedToday ? p.flameIcon : p.lineStrong}
          label={
            studiedToday
              ? tr('Chuỗi {0} ngày học. Xem tiến độ', streak)
              : tr('Chuỗi {0} ngày học, hôm nay chưa học. Xem tiến độ', streak)
          }
          onPress={() => router.navigate('/progress' as Href)}
        />
      )}
      {balance !== undefined && (
        <Stat
          icon="coins"
          value={compactCredits(balance)}
          color={p.warn}
          iconColor={p.coinIcon}
          label={tr('Còn {0}. Mở để nạp', creditText(balance))}
          onPress={() => router.push(routes.credits)}
        />
      )}
      <NotificationBell />
    </View>
  );
});

function Stat({
  icon,
  value,
  color,
  iconColor = color,
  label,
  onPress,
}: {
  icon: IconName;
  value: string;
  color: string;
  iconColor?: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.item}
    >
      <Icon name={icon} size={26} color={iconColor} weight="fill" />
      <Txt variant="heading" style={{ color }}>
        {value}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, minHeight: 44 },
});
