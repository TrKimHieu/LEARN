import type { UnitGeneration, UnitStatus } from '@learn/contracts';
import { Pressable, StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Button } from './button';
import { Icon } from './icon';
import { PopIn } from './pop-in';
import { ProgressBar } from './surface';
import { Txt } from './text';

const EDGE = 4;

/**
 * Đầu chương trên lộ trình (spec G6). READY: thẻ xanh có gờ, tiến độ, nút bí kíp. Chưa có bài: thẻ
 * trung tính — nút "Tạo chương này", đang sinh (linh vật + tiến độ), hoặc "Thử lại".
 */
export function UnitHeader({
  title,
  done,
  total,
  status,
  mastered,
  onGuidebook,
  onGenerate,
  generateLabel = 'Tạo chương này',
  generating = false,
  error,
  generation,
}: {
  title: string;
  done: number;
  total: number;
  status: UnitStatus;
  mastered: boolean;
  onGuidebook?: () => void;
  onGenerate?: () => void;
  /** Nhãn nút kèm giá credit. */
  generateLabel?: string;
  /** Đang gửi yêu cầu tạo chương: nút quay, không bấm lại được. */
  generating?: boolean;
  /** Lý do không tạo được (hết lượt, mất mạng…), hiện ngay dưới tên chương. */
  error?: string | null;
  generation?: UnitGeneration | null;
}) {
  const p = usePalette();
  const ready = status === 'READY';
  const stuck = !ready && !!generation?.stuck;
  const busy = !ready && !stuck && (generating || status === 'GENERATING');
  const waiting = status !== 'GENERATING' || !!generation?.queued;
  const reason = ready ? null : (error ?? generation?.error);
  // Nhãn kèm giá dài: nút nằm dưới tên chương, không ép tên xuống nhiều dòng.
  const askGenerate = !ready && !busy && !!onGenerate;
  const retry = stuck || status === 'FAILED' || !!reason;
  return (
    <View style={[styles.shell, { backgroundColor: ready ? p.primaryEdge : p.lineStrong }]}>
      <View
        style={[
          styles.face,
          askGenerate && styles.stacked,
          ready
            ? { backgroundColor: p.primary }
            : { backgroundColor: p.panel, borderColor: p.line, borderWidth: 2 },
        ]}
      >
        <View style={[{ gap: 2 }, !askGenerate && { flex: 1 }]}>
          <View style={styles.row}>
            <Txt variant="heading" style={{ color: ready ? p.primaryFg : p.fg, flexShrink: 1 }}>
              {title}
            </Txt>
            {mastered && ready && <Icon name="star" size={18} color={p.primaryFg} weight="fill" />}
          </View>
          {ready ? (
            <Txt variant="small" style={{ color: p.primaryFg }}>{`${done}/${total} bài`}</Txt>
          ) : busy ? (
            <>
              <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
                {waiting ? 'Đang chờ đến lượt…' : 'Đang tạo bài…'}
              </Txt>
              <ProgressBar
                value={Math.max(4, generation?.progress ?? 0)}
                max={100}
                height={8}
                label={`Tiến độ tạo ${title}`}
              />
            </>
          ) : stuck ? (
            <Txt variant="small" tone="subtle">
              Tạo quá lâu
            </Txt>
          ) : status === 'FAILED' ? (
            <Txt variant="small" tone="subtle">
              Tạo lỗi
            </Txt>
          ) : null}
          {ready && !!generation?.missing && (
            <Txt variant="small" style={{ color: p.primaryFg }}>
              {`Còn ${generation.missing} phần chưa sinh được`}
            </Txt>
          )}
          {reason && !busy && (
            <Txt variant="small" style={{ color: p.bad }}>
              {reason}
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
        {busy && (
          <PopIn>
            <Mascot state={waiting ? 'thinking' : 'working'} size={64} />
          </PopIn>
        )}
        {askGenerate && (
          <Button
            label={retry ? 'Thử lại' : generateLabel}
            size="sm"
            fullWidth
            variant="secondary"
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
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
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
