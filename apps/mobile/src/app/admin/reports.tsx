import { View } from 'react-native';
import { REPORT_REASON_LABEL, type AdminReport } from '@/contracts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  Screen,
  SectionTitle,
  Txt,
} from '@/components/ui';
import { useAdminReports, useResolveReport } from '@/features/moderation/moderation-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { relativeTime } from '@/lib/format';
import { space } from '@/theme/tokens';

const STATUS_LABEL = { OPEN: 'Chờ xử lý', DISMISSED: 'Đã bỏ qua', REMOVED: 'Đã gỡ' } as const;

/** Báo cáo vi phạm: xử lý trong 24 giờ (Điều khoản sử dụng). Server chặn thật bằng RolesGuard. */
export default function AdminReportsScreen() {
  const reports = useAdminReports();

  if (reports.isLoading) {
    return (
      <Screen>
        <LoadingState rows={3} height={96} label="Đang tải báo cáo" />
      </Screen>
    );
  }
  if (!reports.data) {
    return (
      <Screen onRefresh={reports.refetch}>
        <ErrorState
          title="Không tải được báo cáo"
          description={errorText(reports.error, 'Vui lòng thử lại.')}
          detail={errorDetail(reports.error)}
          onRetry={() => void reports.refetch()}
        />
      </Screen>
    );
  }
  const open = reports.data.reports.filter((r) => r.status === 'OPEN');
  const done = reports.data.reports.filter((r) => r.status !== 'OPEN');
  return (
    <Screen width="reading" onRefresh={reports.refetch}>
      <SectionTitle title={`Chờ xử lý (${open.length})`} />
      {open.length === 0 ? (
        <EmptyState compact title="Không có báo cáo chờ xử lý" />
      ) : (
        open.map((r) => <ReportCard key={r.id} report={r} />)
      )}
      {done.length > 0 && <SectionTitle title="Đã xử lý gần đây" />}
      {done.map((r) => (
        <ReportCard key={r.id} report={r} />
      ))}
    </Screen>
  );
}

const KIND = {
  COURSE: 'Khoá học',
  USER: 'Người dùng',
  LESSON: 'Bài học AI',
  CARD: 'Thẻ AI',
} as const;

function ReportCard({ report: r }: { report: AdminReport }) {
  const resolve = useResolveReport();
  const kind = KIND[r.targetType];
  const removable = r.targetType === 'COURSE' || r.targetType === 'USER';
  const remove = async () => {
    const ok = await confirmAction({
      title: r.targetType === 'COURSE' ? 'Gỡ khoá học này?' : 'Khoá tài khoản này?',
      message:
        r.targetType === 'COURSE'
          ? 'Khoá học bị xoá, người học được báo, link chia sẻ bị thu hồi.'
          : 'Người dùng không đăng nhập được nữa, nội dung đã chia sẻ bị gỡ khỏi người khác.',
      confirmLabel: r.targetType === 'COURSE' ? 'Gỡ khoá học' : 'Khoá tài khoản',
    });
    if (ok) resolve.mutate({ id: r.id, action: 'REMOVE' });
  };
  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Badge label={kind} tone="outline" />
        <Txt variant="smallStrong" numberOfLines={3} style={{ flex: 1 }}>
          {r.targetLabel ?? '(không còn tồn tại)'}
        </Txt>
      </View>
      <Txt variant="small">{REPORT_REASON_LABEL[r.reason]}</Txt>
      {r.detail && (
        <Txt variant="small" tone="subtle">
          {r.detail}
        </Txt>
      )}
      <Txt variant="caption" tone="subtle">
        {[
          r.reporterName,
          relativeTime(r.createdAt),
          ...(r.status === 'OPEN' ? [] : [STATUS_LABEL[r.status]]),
        ].join(' · ')}
      </Txt>
      {r.status === 'OPEN' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {removable && (
            <Button
              label={r.targetType === 'COURSE' ? 'Gỡ khoá học' : 'Khoá tài khoản'}
              variant="danger"
              size="sm"
              loading={resolve.isPending && resolve.variables?.action === 'REMOVE'}
              onPress={() => void remove()}
            />
          )}
          <Button
            label={removable ? 'Bỏ qua' : 'Đã xem'}
            variant="secondary"
            size="sm"
            loading={resolve.isPending && resolve.variables?.action === 'DISMISS'}
            onPress={() => resolve.mutate({ id: r.id, action: 'DISMISS' })}
          />
        </View>
      )}
      {resolve.isError && (
        <InlineError>{errorText(resolve.error, 'Không xử lý được.')}</InlineError>
      )}
    </Card>
  );
}
