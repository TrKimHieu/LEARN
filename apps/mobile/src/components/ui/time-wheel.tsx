import { useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { playFeedback } from '@/lib/feedback';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { radius } from '@/theme/tokens';
import { Txt } from './text';
import { tr } from '@/i18n';

const ITEM = 48;
/** Số hàng nhìn thấy ở trên và dưới hàng đang chọn. */
const HALF = 2;

export const hourText = (h: number) => `${h}:00`;

/** Bánh xe cuộn chọn giờ. Khung cuộn native tự hãm vào từng hàng; giờ ở giữa là giờ đang chọn. */
export function TimeWheel({
  hours,
  value,
  onChange,
}: {
  hours: readonly number[];
  value: number;
  onChange: (hour: number) => void;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  const [index, setIndex] = useState(() => Math.max(0, hours.indexOf(value)));
  const current = useRef(index);
  const clamp = (i: number) => Math.max(0, Math.min(hours.length - 1, i));

  const pick = (i: number) => {
    if (i === current.current) return;
    current.current = i;
    setIndex(i);
    playFeedback('select');
    onChange(hours[i]!);
  };
  const goTo = (i: number) => {
    const to = clamp(i);
    scroll.current?.scrollTo({ y: to * ITEM, animated: !reduced });
    pick(to);
  };

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={tr('Chọn giờ')}
      accessibilityValue={{ text: hourText(hours[index]!) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        goTo(current.current + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <View pointerEvents="none" style={[styles.band, { backgroundColor: p.brandSoft }]} />
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: HALF * ITEM }}
        // Android bỏ qua `contentOffset`: đặt vị trí đầu khi đã biết chiều cao.
        onContentSizeChange={() => {
          if (placed.current) return;
          placed.current = true;
          scroll.current?.scrollTo({ y: current.current * ITEM, animated: false });
        }}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) =>
          pick(clamp(Math.round(e.nativeEvent.contentOffset.y / ITEM)))
        }
      >
        {hours.map((h, i) => (
          <Pressable key={h} onPress={() => goTo(i)} style={styles.item}>
            <Txt
              variant={i === index ? 'title' : 'heading'}
              style={{
                color: i === index ? p.primary : p.fgSubtle,
                opacity: Math.abs(i - index) > 1 ? 0.5 : 1,
                fontVariant: ['tabular-nums'],
              }}
            >
              {hourText(h)}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: ITEM * (HALF * 2 + 1) },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: HALF * ITEM,
    height: ITEM,
    borderRadius: radius.card,
  },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
});
