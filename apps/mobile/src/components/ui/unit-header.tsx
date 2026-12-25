import type { UnitGeneration, UnitStatus } from '@learn/contracts';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Button } from './button';
import { PopIn } from './pop-in';
import { ProgressBar } from './surface';
import { Txt } from './text';
import { tr } from '@/i18n';

const EDGE = 4;

/** Tên chương đã có bài, giữa hai nét kẻ mờ: chỉ banner đầu màn Học mới là khối nổi. */
export function UnitDivider({
  title,
  missing = 0,
  retrying = false,
  progress = 0,
  error,
  onRetry,
  onLayout,
  testID,
}: {
  /** Bỏ trống ở chương đầu: banner đã là tiêu đề của nó. */
  title?: string;
  /** Số bài AI chưa tạo được. */
  missing?: number;
  /** Đang tạo nốt các bài thiếu. */
  retrying?: boolean;
  progress?: number;
  /** Lý do lần tạo lại không gửi được. */
  error?: string | null;
  /** Bỏ trống khi người xem không có quyền tạo bài. */
  onRetry?: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
  testID?: string;
}) {
  const p = usePalette();
  const line = <View style={[styles.line, { backgroundColor: p.line }]} />;
  return (
    <View style={styles.divider} onLayout={onLayout} testID={testID}>
      {line}
      <View style={styles.dividerText}>
        {title && (
          <Txt variant="heading" tone="subtle" style={styles.center} accessibilityRole="header">
            {title}
          </Txt>
        )}
        {missing > 0 && (
          <Txt variant="small" tone="subtle" style={styles.center} accessibilityLiveRegion="polite">
            {retrying
              ? tr('Đang tạo nốt {0} bài…', missing)
              : tr('Còn {0} bài chưa tạo được', missing)}
          </Txt>
        )}
        {retrying && (
          <ProgressBar
            value={Math.max(4, progress)}
            max={100}
            height={8}
            label={tr('Tiến độ tạo các bài còn thiếu')}
          />
        )}
        {error && !retrying && (
          <Txt variant="small" style={[styles.center, { color: p.bad }]}>
            {error}
          </Txt>
        )}
        {missing > 0 && !retrying && onRetry && (
          <Button
            label={tr('Tạo lại')}
            icon="retry"
            size="sm"
            variant="secondary"
            style={styles.retry}
            onPress={onRetry}
          />
        )}
      </View>
      {line}
    </View>
  );
}

/** Thẻ chương chưa có bài: nút "Tạo chương này", đang sinh (linh vật + tiến độ), hoặc "Thử lại". */
export function UnitHeader({
  title,
  status,
  onGenerate,
  generateLabel = tr('Tạo chương này'),
  generating = false,
  error,
  generation,
}: {
  title: string;
  status: UnitStatus;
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
  const stuck = !!generation?.stuck;
  const busy = !stuck && (generating || status === 'GENERATING');
  const waiting = status !== 'GENERATING' || !!generation?.queued;
  const reason = error ?? generation?.error;
  // Nhãn kèm giá dài: nút nằm dưới tên chương, không ép tên xuống nhiều dòng.
  const askGenerate = !busy && !!onGenerate;
  const retry = stuck || status === 'FAILED' || !!reason;
  return (
    <View style={[styles.shell, { backgroundColor: p.lineStrong }]}>
      <View
        style={[
          styles.face,
          askGenerate && styles.stacked,
          { backgroundColor: p.panel, borderColor: p.line, borderWidth: 2 },
        ]}
      >
        <View style={[{ gap: 2 }, !askGenerate && { flex: 1 }]}>
          <Txt variant="heading">{title}</Txt>
          {busy ? (
            <>
              <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
                {waiting ? tr('Đang chờ đến lượt…') : tr('Đang tạo bài…')}
              </Txt>
              <ProgressBar
                value={Math.max(4, generation?.progress ?? 0)}
                max={100}
                height={8}
                label={tr('Tiến độ tạo {0}', title)}
              />
            </>
          ) : stuck ? (
            <Txt variant="small" tone="subtle">
              {tr('Tạo quá lâu')}
            </Txt>
          ) : status === 'FAILED' ? (
            <Txt variant="small" tone="subtle">
              {tr('Tạo lỗi')}
            </Txt>
          ) : null}
          {reason && !busy && (
            <Txt variant="small" style={{ color: p.bad }}>
              {reason}
            </Txt>
          )}
        </View>
        {busy && (
          <PopIn>
            <Mascot state={waiting ? 'thinking' : 'working'} size={64} />
          </PopIn>
        )}
        {askGenerate && (
          <Button
            label={retry ? tr('Thử lại') : generateLabel}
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
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  // Nét kẻ luôn còn chỗ khi tên chương dài.
  dividerText: { flexShrink: 1, maxWidth: '70%', gap: 2 },
  center: { textAlign: 'center' },
  retry: { alignSelf: 'center', marginTop: space.sm },
  line: { flex: 1, height: 2, borderRadius: 1 },
});
