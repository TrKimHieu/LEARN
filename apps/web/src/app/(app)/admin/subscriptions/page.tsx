'use client';

import { formatDate } from '@/lib/format';
import { useAdminSubscriptions } from '@/features/admin/admin-api';
import { StatusChip } from '@/features/admin/status-chip';
import {
  PageHeader,
  Table,
  TableCard,
  Tbody,
  Td,
  Th,
  TableEmpty,
  TableSkeleton,
  Thead,
} from '@/components/ui';
import { ErrorState } from '@/components/ui/states';
import { Reveal } from '@/lib/motion';
import { errorDetail, errorText } from '@/lib/api-client';
import { usePageTitle } from '@/lib/use-page-title';

export default function AdminSubscriptionsPage() {
  usePageTitle('Quản trị · Gói đăng ký');
  const subscriptions = useAdminSubscriptions();

  return (
    <section>
      <PageHeader title="Gói đăng ký" />

      {subscriptions.isLoading && <TableSkeleton columns={4} />}

      {subscriptions.isError && (
        <ErrorState
          title="Không tải được danh sách gói"
          description={errorText(subscriptions.error, 'Vui lòng thử lại.')}
          detail={errorDetail(subscriptions.error)}
          onRetry={() => void subscriptions.refetch()}
        />
      )}

      {subscriptions.data && subscriptions.data.subscriptions.length === 0 && (
        <TableEmpty
          icon="star"
          title="Chưa có gói trả phí nào đang hoạt động"
          description="Mọi người dùng hiện đều ở gói Free. Không có việc gì phải làm ở đây."
        />
      )}

      {subscriptions.data && subscriptions.data.subscriptions.length > 0 && (
        <Reveal>
          <TableCard>
            <Table>
              <Thead>
                <Th>Email</Th>
                <Th>Gói</Th>
                <Th>Trạng thái</Th>
                <Th>Kết thúc kỳ</Th>
              </Thead>
              <Tbody>
                {subscriptions.data.subscriptions.map((s) => (
                  <tr key={s.userId}>
                    <Td className="font-medium text-fg">{s.email}</Td>
                    <Td className="font-medium">{s.planCode}</Td>
                    <Td>
                      <StatusChip status={s.status} />
                    </Td>
                    <Td className="whitespace-nowrap text-fg-subtle">
                      {s.currentPeriodEnd
                        ? formatDate(s.currentPeriodEnd)
                        : 'Không có'}
                    </Td>
                  </tr>
                ))}
              </Tbody>
            </Table>
          </TableCard>
        </Reveal>
      )}
    </section>
  );
}
