import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, Txt } from '@/components/ui';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { TIMING } from '@/theme/motion';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { swipeGrade, type Grade } from '../review-session';
import { tr } from '@/i18n';
import { directionSign } from '@/i18n/direction';

/**
 * Bọc một thẻ để vuốt chấm: phải = Thuộc, trái = Chưa thuộc. Giao diện phải sang trái thì ngược lại,
 * cùng phía với nút. Dùng chung cho ôn bộ thẻ và ôn đến hạn.
 * `resetKey` đổi (sang thẻ mới, lượt chấm lỗi) thì thẻ về giữa.
 */
export function SwipeCard({
  enabled,
  onSwipe,
  resetKey,
  cardKey,
  children,
}: {
  enabled: boolean;
  onSwipe: (g: Grade) => void;
  resetKey: string;
  /** Đổi = thẻ mới: thẻ trồi lên từ dưới xấp. */
  cardKey: string | number;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const dx = useSharedValue(0);
  const enter = useSharedValue(0);
  // Thẻ đang bay ra: vuốt thêm lúc này không được chấm lần hai.
  const leaving = useSharedValue(false);

  const pan = usePanGesture({
    testID: 'swipe-card',
    enabled,
    // Chỉ bắt vuốt ngang rõ ràng: chạm để lật và cuộn dọc vẫn hoạt động.
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      if (!leaving.get()) dx.set(e.translationX);
    },
    onDeactivate: (e) => {
      'worklet';
      if (leaving.get()) return;
      const picked = e.canceled ? null : swipeGrade(e.translationX * directionSign);
      if (!picked) {
        dx.set(withTiming(0, TIMING.base));
        return;
      }
      // Thẻ bay ra theo hướng vuốt rồi mới chấm.
      leaving.set(true);
      dx.set(
        withTiming((picked === 'GOOD' ? 600 : -600) * directionSign, TIMING.fast, () => {
          scheduleOnRN(onSwipe, picked);
        }),
      );
    },
  });

  useEffect(() => {
    leaving.set(false);
    dx.set(0);
  }, [resetKey, dx, leaving]);
  useEffect(() => {
    enter.set(reduced ? 1 : 0);
    if (!reduced) enter.set(withTiming(1, TIMING.base));
  }, [cardKey, reduced, enter]);

  const card = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [
      { translateX: dx.get() },
      { translateY: interpolate(enter.get(), [0, 1], [28, 0]) },
      { scale: interpolate(enter.get(), [0, 1], [0.92, 1]) },
      { rotate: `${interpolate(dx.get(), [-300, 300], [-8, 8])}deg` },
    ],
  }));
  // Nhãn hiện dần theo hướng vuốt để người dùng biết thả tay sẽ chấm gì.
  const good = useAnimatedStyle(() => ({
    opacity: interpolate(dx.get() * directionSign, [0, 96], [0, 1], Extrapolation.CLAMP),
  }));
  const again = useAnimatedStyle(() => ({
    opacity: interpolate(dx.get() * directionSign, [-96, 0], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flexGrow: 1 }, card]}>
        {children}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.stamp,
            { left: space.md, borderColor: p.okLine, backgroundColor: p.okSoft },
            good,
          ]}
        >
          <Icon name="check" size={18} color={p.ok} />
          <Txt variant="bodyStrong" style={{ color: p.ok }}>
            {tr('Thuộc')}
          </Txt>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.stamp,
            { right: space.md, borderColor: p.badLine, backgroundColor: p.badSoft },
            again,
          ]}
        >
          <Icon name="x" size={18} color={p.bad} />
          <Txt variant="bodyStrong" style={{ color: p.bad }}>
            {tr('Chưa thuộc')}
          </Txt>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  stamp: {
    position: 'absolute',
    top: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
});
