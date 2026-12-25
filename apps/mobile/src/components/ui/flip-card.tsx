import { useEffect, useImperativeHandle, useState, type Ref } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Txt } from './text';
import { tr } from '@/i18n';

/** Thẻ giãn hết phần khung còn lại; đây là chiều cao tối thiểu trên máy thấp (thẻ dài cần cao hơn). */
export const FLIP_CARD_HEIGHT = 240;
/** Điện thoại xoay ngang, thẻ ngắn: vừa trọn trên thanh nút, không bị che nửa dưới. */
const SHORT_SCREEN_HEIGHT = 180;
const LONG_HEIGHT = 480;
const LONG_TEXT = 180;
const FLIP_MS = 420;
/** Chữ ngắn hơn mức này thì hiện cỡ lớn, giữa thẻ. */
const SHORT_TEXT = 60;

/** Nút lật nằm ở thanh đáy của màn, ngoài thẻ. */
export type FlipHandle = { flip: () => void };

type FlipCardProps = {
  ref?: Ref<FlipHandle>;
  cardId?: string;
  prompt: string;
  answer: string;
  /** Câu trong tài liệu nguồn chứng minh mặt sau. */
  source?: string | null;
  /** Gọi sau mỗi lần lật (`true` = đang hiện đáp án), kể cả khi kích hoạt bằng trình đọc màn hình. */
  onFlip?: (revealed: boolean) => void;
};

/**
 * Thẻ lật 3D: hai mặt cùng xoay quanh trục dọc, chữ xoay theo mặt thẻ. Mặt sau chỉ được mount từ lần
 * lật đầu tiên, nên đáp án không có trong cây (kể cả với trình đọc màn hình) trước khi người dùng lật.
 * Mặt đang úp bị ẩn khỏi trình đọc màn hình. "Giảm chuyển động" thì đổi mặt ngay, không xoay.
 */
export function FlipCard(props: FlipCardProps) {
  // Remount on card or content change so even a one-frame render cannot expose the next answer.
  return (
    <FlipCardFace key={JSON.stringify([props.cardId, props.prompt, props.answer])} {...props} />
  );
}

function FlipCardFace({ ref, prompt, answer, source, onFlip }: FlipCardProps) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const [backMounted, setBackMounted] = useState(false);
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(turn, {
      toValue: revealed ? 1 : 0,
      duration: reduced ? 0 : FLIP_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [revealed, reduced, turn]);

  const long = Math.max(prompt.length, answer.length) > LONG_TEXT;
  const lines = long ? 14 : 7;
  const { shortHeight } = useLayout();
  const brief = shortHeight && !source && Math.max(prompt.length, answer.length) <= SHORT_TEXT;
  const minHeight = long ? LONG_HEIGHT : brief ? SHORT_SCREEN_HEIGHT : FLIP_CARD_HEIGHT;

  const flip = () => {
    const next = !revealed;
    setBackMounted(true);
    setRevealed(next);
    onFlip?.(next);
    if (Platform.OS !== 'web') {
      AccessibilityInfo.announceForAccessibility(
        next ? tr('Đáp án: {0}', answer) : tr('Câu hỏi: {0}', prompt),
      );
    }
  };

  useImperativeHandle(ref, () => ({ flip }));

  const face = { backgroundColor: p.panel, borderColor: p.line };
  const frontRotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  return (
    // Lật lần đầu bằng nút ở thanh đáy; lật lại thì chạm thẻ, nên lúc đó thẻ mới là một nút.
    <Pressable
      onPress={flip}
      accessible={revealed}
      accessibilityRole="button"
      accessibilityLabel={
        revealed
          ? tr('Đáp án: {0}', answer) + (source ? `. ${tr('Nguồn: {0}', source)}` : '')
          : undefined
      }
      accessibilityHint={tr('Lật lại xem câu hỏi')}
      style={{ flexGrow: 1, minHeight }}
    >
      <Animated.View
        style={[
          styles.face,
          face,
          { transform: [{ perspective: 1000 }, { rotateY: frontRotate }] },
        ]}
        {...hiddenWhen(revealed)}
      >
        <Txt variant="caption" tone="subtle" style={styles.text}>
          {tr('Câu hỏi')}
        </Txt>
        <Txt
          variant={prompt.length > SHORT_TEXT ? 'bodyStrong' : 'title'}
          style={styles.text}
          numberOfLines={lines - 1}
          aria-live={Platform.OS === 'web' ? 'polite' : undefined}
        >
          {prompt}
        </Txt>
      </Animated.View>
      {backMounted && (
        <Animated.View
          style={[
            styles.face,
            face,
            { transform: [{ perspective: 1000 }, { rotateY: backRotate }] },
          ]}
          {...hiddenWhen(!revealed)}
        >
          <Txt variant="caption" tone="subtle" style={styles.text}>
            {tr('Đáp án')}
          </Txt>
          <Txt
            variant={answer.length > SHORT_TEXT ? 'body' : 'title'}
            style={styles.text}
            numberOfLines={lines}
            aria-live={Platform.OS === 'web' ? 'polite' : undefined}
          >
            {answer}
          </Txt>
          {source ? (
            <Txt variant="caption" tone="subtle" style={styles.text} numberOfLines={4}>
              {tr('Nguồn: “{0}”', source)}
            </Txt>
          ) : null}
        </Animated.View>
      )}
    </Pressable>
  );
}

/** Mặt đang úp: không đọc, không chạm được (cả iOS, Android và bản web). */
function hiddenWhen(hidden: boolean) {
  return {
    accessibilityElementsHidden: hidden,
    importantForAccessibility: hidden ? ('no-hide-descendants' as const) : ('auto' as const),
    'aria-hidden': hidden,
    pointerEvents: hidden ? ('none' as const) : ('auto' as const),
  };
}

const styles = StyleSheet.create({
  text: { textAlign: 'center' },
  face: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backfaceVisibility: 'hidden',
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: space.lg,
    // Chừa đáy thẻ cho nút đọc to; hai đầu bằng nhau để chữ vẫn đúng giữa.
    paddingVertical: 56,
    gap: space.md,
    justifyContent: 'center',
  },
});
