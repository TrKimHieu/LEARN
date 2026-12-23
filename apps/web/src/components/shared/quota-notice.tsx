import { Icon } from '@/components/ui/icon';
import { cn } from '@/components/ui/cn';

const METRIC_LABEL: Record<string, string> = {
  COURSES_CREATED: 'khóa học',
  DOCUMENTS_UPLOADED: 'tài liệu trong tháng',
};

/** Băng cảnh báo 402 QUOTA_EXCEEDED — giới hạn chống lạm dụng, không phải credit. */
export function QuotaNotice({
  metric,
  limit,
  used,
  className,
}: {
  metric: string;
  limit: number;
  used: number;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-card border border-warn-line bg-warn-soft px-4 py-3.5 text-sm leading-relaxed text-warn',
        className,
      )}
    >
      <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p>
          Bạn đã dùng <b className="tabular-nums">{used}</b>/<b className="tabular-nums">{limit}</b>{' '}
          {METRIC_LABEL[metric] ?? metric}, đã chạm giới hạn.
        </p>
      </div>
    </div>
  );
}
