import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Txt } from '@/components/ui';
import { PopIn } from '@/components/ui/pop-in';
import { playFeedback } from '@/lib/feedback';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { font, radius, space } from '@/theme/tokens';
import type { Mark } from '../verdict';
import { tr } from '@/i18n';

/** Một lựa chọn bấm được — dùng chung cho các dạng câu hỏi chọn đáp án. */
export function Option({
  selected,
  label,
  onPress,
  center = false,
  mark,
  children,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
  center?: boolean;
  /** Sau khi chấm: ô này đúng hay sai. */
  mark?: Mark;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const was = useRef(selected);
  // Vừa được chọn thì nhún một cái; ô đã chọn sẵn lúc mở thì đứng yên.
  useEffect(() => {
    const picked = selected && !was.current;
    was.current = selected;
    if (!picked || reduced) return;
    scale.setValue(0.96);
    const anim = Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true });
    anim.start();
    return () => {
      anim.stop();
      scale.setValue(1);
    };
  }, [selected, reduced, scale]);

  const [border, background] =
    mark === 'ok'
      ? [p.okLine, p.okSoft]
      : mark === 'bad'
        ? [p.badLine, p.badSoft]
        : selected
          ? [p.primary, p.brandSoft]
          : [p.line, null];
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={() => {
          playFeedback('select');
          onPress();
        }}
        role="radio"
        aria-checked={selected}
        accessibilityLabel={
          mark ? `${label}, ${mark === 'ok' ? tr('đáp án đúng') : tr('bạn chọn sai')}` : label
        }
        style={({ pressed }) => [
          styles.option,
          // Ô nổi có gờ đáy; nhấn thì lún xuống đúng phần gờ mất đi, chiều cao không đổi.
          {
            borderBottomWidth: pressed ? 2 : 4,
            transform: [{ translateY: pressed ? 2 : 0 }],
            marginBottom: pressed ? 2 : 0,
            justifyContent: center ? 'center' : 'flex-start',
            borderColor: border,
            backgroundColor: background ?? (pressed ? p.panel2 : p.panel),
          },
        ]}
      >
        {children}
        {mark && (
          <PopIn style={[styles.mark, { backgroundColor: mark === 'ok' ? p.ok : p.bad }]}>
            <Icon name={mark === 'ok' ? 'check' : 'x'} size={14} weight="bold" color={p.panel} />
          </PopIn>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function LetterChip({
  selected,
  mark,
  children,
}: {
  selected: boolean;
  mark?: Mark;
  children: React.ReactNode;
}) {
  const p = usePalette();
  const fill = mark === 'ok' ? p.ok : mark === 'bad' ? p.bad : selected ? p.primary : null;
  return (
    <View
      style={[
        styles.letter,
        {
          backgroundColor: fill ?? p.panel,
          borderColor: fill ?? p.lineStrong,
        },
      ]}
    >
      <Txt
        variant="caption"
        style={{
          color: mark ? p.panel : selected ? p.primaryFg : p.fgMuted,
          ...font.semibold,
        }}
      >
        {children}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: 2,
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
