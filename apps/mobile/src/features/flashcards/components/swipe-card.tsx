import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { swipeGrade, type Grade } from '../review-session';

/**
 * Bọc một thẻ để vuốt chấm: phải = Thuộc, trái = Chưa thuộc. Dùng chung cho ôn bộ thẻ và ôn đến hạn.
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
  // Ref giữ giá trị mới nhất cho PanResponder tạo một lần.
  const latest = useRef({ enabled, onSwipe });
  latest.current = { enabled, onSwipe };
  const [dx] = useState(() => new Animated.Value(0));
  const [pan] = useState(() =>
    PanResponder.create({
      // Chỉ bắt vuốt ngang rõ ràng: chạm để lật và cuộn dọc vẫn hoạt động.
      // Capture: thẻ con là Pressable (chạm để lật) nên phải giành cử chỉ ở pha capture mới vuốt được.
      onMoveShouldSetPanResponderCapture: (_, g) =>
        latest.current.enabled && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderMove: (_, g) => dx.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const picked = swipeGrade(g.dx);
        if (!picked) {
          Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start();
          return;
        }
        // Thẻ bay ra theo hướng vuốt rồi mới chấm.
        Animated.timing(dx, {
          toValue: picked === 'GOOD' ? 600 : -600,
          duration: 180,
          useNativeDriver: true,
        }).start(() => latest.current.onSwipe(picked));
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () =>
        Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
    }),
  );
  useEffect(() => dx.setValue(0), [resetKey, dx]);
  const reduced = useReducedMotion();
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      enter.setValue(1);
      return;
    }
    enter.setValue(0);
    const anim = Animated.spring(enter, { toValue: 1, friction: 7, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [cardKey, reduced, enter]);

  return (
    <Animated.View
      {...pan.panHandlers}
      style={{
        flexGrow: 1,
        opacity: enter,
        transform: [
          { translateX: dx },
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
          { rotate: dx.interpolate({ inputRange: [-300, 300], outputRange: ['-8deg', '8deg'] }) },
        ],
      }}
    >
      {children}
      {/* Nhãn hiện dần theo hướng vuốt để người dùng biết thả tay sẽ chấm gì. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.stamp,
          { left: space.md, borderColor: p.okLine, backgroundColor: p.okSoft },
          {
            opacity: dx.interpolate({
              inputRange: [0, 96],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <Icon name="check" size={18} color={p.ok} />
        <Txt variant="bodyStrong" style={{ color: p.ok }}>
          Thuộc
        </Txt>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.stamp,
          { right: space.md, borderColor: p.badLine, backgroundColor: p.badSoft },
          {
            opacity: dx.interpolate({
              inputRange: [-96, 0],
              outputRange: [1, 0],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <Icon name="x" size={18} color={p.bad} />
        <Txt variant="bodyStrong" style={{ color: p.bad }}>
          Chưa thuộc
        </Txt>
      </Animated.View>
    </Animated.View>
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
