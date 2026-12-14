'use client';

import { useId, useState } from 'react';
import {
  REPORT_REASON_LABEL,
  reportReasonSchema,
  type ReportReason,
  type ReportTargetType,
} from '@learn/contracts';
import { Button, Field, InlineError, Select, Textarea } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { useReport } from './moderation-api';

/** Form báo cáo vi phạm mở ngay tại chỗ (khoá học, bạn học). Apple 1.2. */
export function ReportForm({
  targetType,
  targetId,
  onDone,
}: {
  targetType: ReportTargetType;
  targetId: string;
  onDone: () => void;
}) {
  const id = useId();
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [detail, setDetail] = useState('');

  if (report.isSuccess) {
    return (
      <div role="status" className="text-sm text-fg">
        Đã gửi báo cáo. Chúng tôi sẽ xem xét trong vòng 24 giờ.{' '}
        <Button size="sm" variant="ghost" onClick={onDone}>
          Đóng
        </Button>
      </div>
    );
  }

  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return;
        report.mutate({ targetType, targetId, reason, detail: detail.trim() || undefined });
      }}
    >
      <Field label="Lý do báo cáo" htmlFor={`${id}-reason`}>
        <Select
          id={`${id}-reason`}
          value={reason}
          onChange={(e) => setReason(e.target.value as ReportReason)}
        >
          <option value="" disabled>
            Chọn lý do
          </option>
          {reportReasonSchema.options.map((r) => (
            <option key={r} value={r}>
              {REPORT_REASON_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Mô tả thêm (không bắt buộc)" htmlFor={`${id}-detail`}>
        <Textarea
          id={`${id}-detail`}
          rows={3}
          maxLength={1000}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
        />
      </Field>
      <p className="text-xs text-fg-subtle">Người bị báo cáo không biết ai đã báo cáo.</p>
      {report.isError && <InlineError>{errorText(report.error, 'Không gửi được báo cáo.')}</InlineError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!reason} loading={report.isPending}>
          Gửi báo cáo
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
