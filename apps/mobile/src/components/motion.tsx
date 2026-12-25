import { useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { directionSign } from '@/i18n/direction';

const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/** Trượt vào chỗ một lần khi mount. Đổi `key` để chạy lại (câu mới, thanh kết quả mới). */
export function SlideIn({
  children,
  x = 0,
  y = 0,
  fade = true,
  style,
}: {
  children: React.ReactNode;
  x?: number;
  y?: number;
  fade?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(x || y ? 0 : 1));
  useEffect(() => {
    if (reduced) {
      t.setValue(1);
      return;
    }
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: 280,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [reduced, t]);
  const from = (px: number) => t.interpolate({ inputRange: [0, 1], outputRange: [px, 0] });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: fade ? t : 1,
          transform: [{ translateX: from(x * directionSign) }, { translateY: from(y) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Phản ứng của khối câu hỏi khi vừa chấm: đúng thì nhún lên. Sai thì đứng yên, máy rung (`playFeedback`). */
export function Reaction({
  mark,
  children,
}: {
  mark: 'ok' | 'bad' | undefined;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const [hop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (mark !== 'ok' || reduced) return;
    const step = (toValue: number, duration: number) =>
      Animated.timing(hop, { toValue, duration, easing: EASE_OUT, useNativeDriver: true });
    const anim = Animated.sequence([step(1, 120), step(0, 260)]);
    anim.start();
    return () => {
      anim.stop();
      hop.setValue(0);
    };
  }, [mark, reduced, hop]);
  return (
    <Animated.View
      style={{
        transform: [
          { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
          { scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Chùm hạt toả ra từ giữa khối cha một lần khi mount. Đặt cạnh hình trong một khung `relative`. */
export function Burst({ big = false }: { big?: boolean }) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(0));
  const colors = [p.okLine, p.amber, p.flameIcon, p.primary];
  const count = big ? 18 : 10;
  const reach = big ? 72 : 44;
  useEffect(() => {
    if (reduced) return;
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: big ? 900 : 650,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [big, reduced, t]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" aria-hidden style={BURST_CENTER}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * 2 * Math.PI;
        const far = reach * (i % 2 ? 1 : 0.7);
        const to = (px: number) => t.interpolate({ inputRange: [0, 1], outputRange: [0, px] });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: colors[i % colors.length],
              opacity: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: to(Math.cos(angle) * far) },
                { translateY: to(Math.sin(angle) * far) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const BURST_CENTER: ViewStyle = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  alignItems: 'center',
  justifyContent: 'center',
};
