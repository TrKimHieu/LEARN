'use client';

import type { AdminCreditOrder } from '@learn/contracts';
import { formatDate } from '@/lib/format';
import { useAdminCreditOrders, useSettleCreditOrder } from '@/features/admin/admin-api';
import { creditText, dots, ORDER_STATUS, vnd } from '@/features/credits/credit-text';
import {
  Badge,
  Button,
  InlineError,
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

/** Đơn nạp credit; xác nhận tay cho người chuyển khoản sai nội dung hoặc sai số tiền. */
export default function AdminCreditOrdersPage() {
  usePageTitle('Quản trị · Nạp credit');
  const orders = useAdminCreditOrders();
  const settle = useSettleCreditOrder();

  function confirmPaid(o: AdminCreditOrder) {
    const ok = window.confirm(
      `Đã nhận ${vnd(o.amountVnd)}? ${o.email} sẽ được cộng ${creditText(o.credits)}. Không thể hoàn tác.`,
    );
    if (ok) settle.mutate(o.id);
  }

  return (
    <section>
      <PageHeader title="Nạp credit" />
      {settle.isError && (
        <InlineError className="mb-4">
          {errorText(settle.error, 'Không xác nhận được, vui lòng thử lại.')}
        </InlineError>
      )}
      {orders.isLoading && <TableSkeleton columns={6} />}
      {orders.isError && (
        <ErrorState
          title="Không tải được đơn nạp"
          description={errorText(orders.error, 'Vui lòng thử lại.')}
          detail={errorDetail(orders.error)}
          onRetry={() => void orders.refetch()}
        />
      )}
      {orders.data?.orders.length === 0 && <TableEmpty icon="card" title="Chưa có đơn nạp nào" />}
      {orders.data && orders.data.orders.length > 0 && (
        <Reveal>
          <TableCard>
            <Table>
              <Thead>
                <Th>Mã đơn</Th>
                <Th>Email</Th>
                <Th align="right">Credit</Th>
                <Th align="right">Số tiền</Th>
                <Th>Ngày tạo</Th>
                <Th>Trạng thái</Th>
              </Thead>
              <Tbody>
                {orders.data.orders.map((o) => (
                  <tr key={o.id}>
                    <Td className="font-medium">{o.code}</Td>
                    <Td className="font-medium text-fg">{o.email}</Td>
                    <Td align="right" className="tabular-nums">
                      {dots(o.credits)}
                    </Td>
                    <Td align="right" className="tabular-nums">
                      {vnd(o.amountVnd)}
                    </Td>
                    <Td className="whitespace-nowrap text-fg-subtle">{formatDate(o.createdAt)}</Td>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Badge tone={o.status === 'PAID' ? 'success' : 'neutral'}>
                          {ORDER_STATUS[o.status]}
                        </Badge>
                        {o.status !== 'PAID' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={settle.isPending}
                            onClick={() => confirmPaid(o)}
                          >
                            Đã nhận tiền
                          </Button>
                        )}
                      </div>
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
