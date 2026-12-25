import { StyleSheet, View, type ViewStyle } from 'react-native';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { Mascot } from '../mascot';
import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Skeleton } from './surface';
import { Txt } from './text';
import { tr } from '@/i18n';

/**
 * Năm trạng thái bắt buộc của một màn có dữ liệu (AGENTS.md của LEARN): Loading · Empty · Error ·
 * Partial · Success. Các khối dưới đây là bốn trạng thái đầu, dùng chung cho mọi màn.
 */

export function LoadingState({
  rows = 3,
  height = 72,
  label,
}: {
  rows?: number;
  height?: number;
  label: string;
}) {
  return (
    <View accessible accessibilityLabel={label} aria-busy style={{ gap: space.md }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={height} />
      ))}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  action,
  compact = false,
}: {
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void; icon?: IconName };
  compact?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      testID="state"
      style={[styles.center, compact ? [styles.box, { borderColor: p.lineStrong }] : styles.whole]}
    >
      {!compact && <Mascot state="sleeping" size={84} />}
      <Txt variant="heading" style={styles.centerText}>
        {title}
      </Txt>
      {description ? (
        <Txt variant="small" tone="subtle" style={styles.centerText}>
          {description}
        </Txt>
      ) : null}
      {action && (
        <Button
          label={action.label}
          icon={action.icon}
          onPress={action.onPress}
          style={{ marginTop: space.sm }}
        />
      )}
    </View>
  );
}

export function ErrorState({
  title,
  description,
  detail,
  onRetry,
}: {
  title: string;
  description: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <View testID="state" accessibilityRole="alert" style={[styles.center, styles.whole]}>
      <Mascot state="alerting" size={80} />
      <Txt variant="heading" style={styles.centerText}>
        {title}
      </Txt>
      <Txt variant="small" tone="subtle" style={styles.centerText}>
        {description}
      </Txt>
      {detail && (
        <Txt variant="caption" tone="subtle" selectable style={styles.centerText}>
          {tr('Mã yêu cầu: {0}', detail)}
        </Txt>
      )}
      {onRetry && (
        <Button
          label={tr('Thử lại')}
          icon="retry"
          variant="secondary"
          onPress={onRetry}
          style={{ marginTop: space.sm }}
        />
      )}
    </View>
  );
}

/** Lỗi ngay tại chỗ (form, hành động) — viền đậm + icon, không chỉ bằng màu (ADR 015). */
export function InlineError({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const p = usePalette();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.inline, { borderColor: p.badLine, backgroundColor: p.badSoft }, style]}
    >
      <Icon name="alert" size={18} color={p.bad} />
      <Txt variant="small" style={{ flex: 1, color: p.bad }}>
        {children}
      </Txt>
    </View>
  );
}

/** Ghi chú / trạng thái "một phần" (Partial) — nền xám nhạt, icon thông tin. */
export function Notice({
  children,
  icon = 'info',
  style,
}: {
  children: React.ReactNode;
  icon?: IconName;
  style?: ViewStyle;
}) {
  const p = usePalette();
  return (
    <View style={[styles.inline, { borderColor: p.line, backgroundColor: p.muted }, style]}>
      <Icon name={icon} size={18} color={p.fg} />
      {/* Chữ trần trong View là lỗi trên web; bọc chuỗi bằng Txt. */}
      <View style={{ flex: 1 }}>
        {typeof children === 'string' ? <Txt variant="small">{children}</Txt> : children}
      </View>
    </View>
  );
}

const METRIC_LABEL: Record<string, string> = {
  COURSES_CREATED: tr('khoá học'),
  DOCUMENTS_UPLOADED: tr('tài liệu trong tháng'),
};

/** Băng cảnh báo 402 QUOTA_EXCEEDED — giới hạn chống lạm dụng, không phải credit. */
export function QuotaNotice({
  metric,
  limit,
  used,
  style,
}: {
  metric: string;
  limit: number;
  used: number;
  style?: ViewStyle;
}) {
  const [before, after] = tr('Bạn đã dùng {0} {1}, đã chạm giới hạn.')
    .replace('{1}', METRIC_LABEL[metric] ?? metric)
    .split('{0}');
  return (
    <Notice icon="alert" style={style}>
      <Txt variant="small">
        {before}
        <Txt variant="smallStrong">
          {used}/{limit}
        </Txt>
        {after}
      </Txt>
    </Notice>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl },
  /** Trạng thái của cả màn: đứng giữa phần khung còn trống. */
  whole: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.xxl },
  /** Trạng thái của một khối nằm giữa nội dung khác. */
  box: {
    paddingVertical: space.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.card,
  },
  centerText: { textAlign: 'center' },
  inline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.control,
    borderWidth: 1,
  },
});
