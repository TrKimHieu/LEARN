import { useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/lib/use-reduced-motion';

/** Nảy vào một lần khi mount. Bật giảm chuyển động thì hiện ngay. */
export function PopIn({
  children,
  delay = 0,
  active = true,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  /** Sai = đứng yên; dùng cho danh sách chỉ thỉnh thoảng mới nảy. */
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  // Bắt đầu từ 0 ngay khung đầu, nếu không sẽ loé đủ cỡ rồi mới nảy.
  const [t] = useState(() => new Animated.Value(active ? 0 : 1));
  useEffect(() => {
    if (!active || reduced) {
      t.setValue(1);
      return;
    }
    t.setValue(0);
    const anim = Animated.spring(t, { toValue: 1, delay, friction: 5, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [active, reduced, delay, t]);
  return (
    <Animated.View style={[style, { opacity: t, transform: [{ scale: t }] }]}>
      {children}
    </Animated.View>
  );
}
