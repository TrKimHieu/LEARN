'use client';

import { useState } from 'react';
import { REPORT_REASON_LABEL, type AdminReport } from '@learn/contracts';
import { useAdminReports, useResolveReport } from '@/features/moderation/moderation-api';
import {
  Badge,
  Button,
  Card,
  InlineError,
  PageHeader,
  SectionTitle,
  TableEmpty,
  TableSkeleton,
  UserText,
} from '@/components/ui';
import { ErrorState } from '@/components/ui/states';
import { errorDetail, errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { usePageTitle } from '@/lib/use-page-title';

const STATUS_LABEL = { OPEN: 'Chờ xử lý', DISMISSED: 'Đã bỏ qua', REMOVED: 'Đã gỡ' } as const;

/** Báo cáo vi phạm: xử lý trong 24 giờ theo Điều khoản sử dụng. */
export default function AdminReportsPage() {
  usePageTitle('Quản trị · Báo cáo vi phạm');
  const reports = useAdminReports();
  const open = reports.data?.reports.filter((r) => r.status === 'OPEN') ?? [];
  const done = reports.data?.reports.filter((r) => r.status !== 'OPEN') ?? [];

  return (
    <section>
      <PageHeader title="Báo cáo vi phạm" />
      {reports.isLoading && <TableSkeleton columns={3} />}
      {reports.isError && (
        <ErrorState
          title="Không tải được báo cáo"
          description={errorText(reports.error, 'Vui lòng thử lại.')}
          detail={errorDetail(reports.error)}
          onRetry={() => void reports.refetch()}
        />
      )}
      {reports.data && (
        <>
          <SectionTitle id="open-title">Chờ xử lý ({open.length})</SectionTitle>
          {open.length === 0 ? (
            <TableEmpty icon="flag" title="Không có báo cáo chờ xử lý" />
          ) : (
            <ul className="grid gap-3" aria-labelledby="open-title">
              {open.map((r) => (
                <ReportCard key={r.id} report={r} />
              ))}
            </ul>
          )}
          {done.length > 0 && (
            <section aria-labelledby="done-title" className="mt-10">
              <SectionTitle id="done-title">Đã xử lý gần đây</SectionTitle>
              <ul className="grid gap-3">
                {done.map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}

const KIND = { COURSE: 'Khoá học', USER: 'Người dùng', LESSON: 'Bài học AI', CARD: 'Thẻ AI' } as const;

function ReportCard({ report: r }: { report: AdminReport }) {
  const resolve = useResolveReport();
  const [confirming, setConfirming] = useState(false);
  const isCourse = r.targetType === 'COURSE';
  const removable = isCourse || r.targetType === 'USER';
  return (
    <li>
      <Card className="grid gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{KIND[r.targetType]}</Badge>
          <span className="min-w-0 flex-1 truncate font-medium text-fg">
            {r.targetLabel ? <UserText>{r.targetLabel}</UserText> : '(không còn tồn tại)'}
          </span>
        </div>
        <p className="text-sm text-fg">{REPORT_REASON_LABEL[r.reason]}</p>
        {r.detail && (
          <p className="min-w-0 text-sm text-fg-muted">
            <UserText full>{r.detail}</UserText>
          </p>
        )}
        <p className="text-xs text-fg-subtle">
          <UserText>{r.reporterName}</UserText> · {relativeTime(r.createdAt)} ·{' '}
          {STATUS_LABEL[r.status]}
        </p>
        {r.status === 'OPEN' &&
          (confirming ? (
            <div role="alert" className="text-sm text-fg">
              <p>
                {isCourse
                  ? 'Khoá học bị xoá, người học được báo, link chia sẻ bị thu hồi.'
                  : 'Người dùng không đăng nhập được nữa, nội dung đã chia sẻ bị gỡ khỏi người khác.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  loading={resolve.isPending}
                  onClick={() => resolve.mutate({ id: r.id, action: 'REMOVE' })}
                >
                  {isCourse ? 'Gỡ khoá học' : 'Khoá tài khoản'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Huỷ
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {removable && (
                <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
                  {isCourse ? 'Gỡ khoá học' : 'Khoá tài khoản'}
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                loading={resolve.isPending}
                onClick={() => resolve.mutate({ id: r.id, action: 'DISMISS' })}
              >
                {removable ? 'Bỏ qua' : 'Đã xem'}
              </Button>
            </div>
          ))}
        {resolve.isError && <InlineError>{errorText(resolve.error, 'Không xử lý được.')}</InlineError>}
      </Card>
    </li>
  );
}
