import { Pressable, StyleSheet, View } from 'react-native';
import { nodeLabel, type NodeKind } from '@/features/learning/path/node-look';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { usePalette } from '@/theme/theme';
import { Icon } from './icon';
import { Txt } from './text';

const W = 62;
const H = 58;
/** Gờ đáy dày hơn nút thường cho nút tròn lớn trên lộ trình. */
const EDGE = 6;
const RING = 7;

/**
 * Nút bài trên lộ trình (spec G6). Chỉ xanh + trung tính: trạng thái phân biệt bằng độ đậm và ký hiệu,
 * kèm nhãn cho trình đọc màn hình.
 */
export function LessonNode({
  kind,
  position,
  title,
  onPress,
}: {
  kind: NodeKind;
  position: number;
  title: string;
  onPress: () => void;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const look = {
    mastered: { bg: p.primary, edge: p.primaryEdge, border: undefined, fg: p.primaryFg },
    faded: { bg: p.brandSoft, edge: p.primary, border: p.primary, fg: p.primary },
    cracked: { bg: p.panel, edge: p.lineStrong, border: p.lineStrong, fg: p.fg },
    next: { bg: p.primary, edge: p.primaryEdge, border: undefined, fg: p.primaryFg },
    new: { bg: p.track, edge: p.lineStrong, border: undefined, fg: p.fgSubtle },
  }[kind];

  return (
    <View
      style={
        kind === 'next'
          ? { padding: RING, borderRadius: (H + RING * 2) / 2, backgroundColor: p.brandSoft }
          : undefined
      }
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={nodeLabel(position, title, kind)}
        style={[styles.shell, { backgroundColor: look.edge }]}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.face,
              {
                backgroundColor: look.bg,
                borderColor: look.border ?? 'transparent',
                borderWidth: look.border ? 2 : 0,
                borderStyle: kind === 'cracked' ? 'dashed' : 'solid',
                transform: [{ translateY: pressed && !reduced ? 0 : -EDGE }],
                // Giảm chuyển động: không lún, nhưng vẫn có phản hồi khi bấm.
                opacity: pressed && reduced ? 0.85 : 1,
              },
            ]}
          >
            {kind === 'new' ? (
              <Txt variant="bodyStrong" style={{ color: look.fg }}>
                {position}
              </Txt>
            ) : (
              <Icon
                name={kind === 'cracked' ? 'bolt' : kind === 'next' ? 'play' : 'star'}
                size={26}
                color={look.fg}
                weight="fill"
              />
            )}
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { width: W, height: H, borderRadius: H / 2, marginTop: EDGE },
  face: {
    width: W,
    height: H,
    borderRadius: H / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
