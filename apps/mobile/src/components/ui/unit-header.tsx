import type { UnitStatus } from '@learn/contracts';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Button } from './button';
import { Icon } from './icon';
import { Txt } from './text';

const EDGE = 4;

/**
 * Đầu chương trên lộ trình (spec G6). READY: thẻ xanh có gờ, tiến độ, nút bí kíp. Chưa có bài: thẻ
 * trung tính — đang sinh, hoặc nút "Tạo chương này".
 */
export function UnitHeader({
  title,
  done,
  total,
  status,
  mastered,
  onGuidebook,
  onGenerate,
  generating = false,
  error,
}: {
  title: string;
  done: number;
  total: number;
  status: UnitStatus;
  mastered: boolean;
  onGuidebook?: () => void;
  onGenerate?: () => void;
  /** Đang gửi yêu cầu tạo chương: nút quay, không bấm lại được. */
  generating?: boolean;
  /** Lý do không tạo được (hết lượt, mất mạng…), hiện ngay dưới tên chương. */
  error?: string | null;
}) {
  const p = usePalette();
  const ready = status === 'READY';
  return (
    <View style={[styles.shell, { backgroundColor: ready ? p.primaryEdge : p.lineStrong }]}>
      <View
        style={[
          styles.face,
          ready
            ? { backgroundColor: p.primary }
            : { backgroundColor: p.panel, borderColor: p.line, borderWidth: 2 },
        ]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.row}>
            <Txt variant="heading" style={{ color: ready ? p.primaryFg : p.fg, flexShrink: 1 }}>
              {title}
            </Txt>
            {mastered && ready && <Icon name="star" size={18} color={p.primaryFg} weight="fill" />}
          </View>
          {ready ? (
            <Txt variant="small" style={{ color: p.primaryFg }}>{`${done}/${total} bài`}</Txt>
          ) : status === 'GENERATING' ? (
            <Txt variant="small" tone="subtle">
              Đang tạo bài…
            </Txt>
          ) : status === 'FAILED' ? (
            <Txt variant="small" tone="subtle">
              Tạo lỗi, thử lại
            </Txt>
          ) : null}
          {error && !ready && (
            <Txt variant="small" style={{ color: p.bad }}>
              {error}
            </Txt>
          )}
        </View>
        {ready && onGuidebook && (
          <Pressable
            onPress={onGuidebook}
            accessibilityRole="button"
            accessibilityLabel="Tóm tắt chương"
            hitSlop={6}
            style={[styles.guide, { borderColor: p.primaryFg }]}
          >
            <Icon name="book" size={20} color={p.primaryFg} />
          </Pressable>
        )}
        {(status === 'PENDING' || status === 'FAILED') && onGenerate && (
          <Button
            label="Tạo chương này"
            size="sm"
            variant="secondary"
            loading={generating}
            onPress={onGenerate}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { borderRadius: radius.card, marginTop: EDGE },
  face: {
    borderRadius: radius.card,
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    transform: [{ translateY: -EDGE }],
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  guide: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
