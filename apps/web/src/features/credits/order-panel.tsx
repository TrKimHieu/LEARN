'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  Button,
  Card,
  ErrorState,
  Icon,
  InlineError,
  PartialNotice,
  Skeleton,
} from '@/components/ui';
import { errorDetail, errorText } from '@/lib/api-client';
import { refreshCredits } from '@/lib/query-refresh';
import { creditText, vnd } from './credit-text';
import { useCreditOrder, usePayDemoOrder } from './credits-api';

/** Một đơn nạp: mã QR và thông tin chuyển khoản, tự đổi sang "đã nạp" khi tiền về. */
export function OrderPanel({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const client = useQueryClient();
  const order = useCreditOrder(orderId);
  const demo = usePayDemoOrder(orderId);
  const paid = order.data?.status === 'PAID';

  useEffect(() => {
    if (paid) void refreshCredits(client);
  }, [paid, client]);

  if (order.isLoading) return <Skeleton className="mt-10 h-72 rounded-card" />;
  if (!order.data)
    return (
      <ErrorState
        className="mt-10"
        title="Không tải được đơn nạp"
        description={errorText(order.error, 'Vui lòng thử lại.')}
        detail={errorDetail(order.error)}
        onRetry={() => void order.refetch()}
      />
    );

  const o = order.data;
  const t = o.transfer;
  return (
    <Card className="mt-10" aria-live="polite">
      {o.status !== 'PENDING' ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-lg font-semibold text-fg">
            <Icon name={paid ? 'check' : 'alert'} size={20} className={paid ? 'text-ok' : ''} />
            {paid ? `Đã nạp ${creditText(o.credits)}` : 'Đơn nạp đã hết hạn'}
          </p>
          <Button onClick={onClose}>{paid ? 'Xong' : 'Tạo đơn mới'}</Button>
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tabular-nums text-fg">
              {creditText(o.credits)} · {vnd(o.amountVnd)}
            </h2>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Chọn gói khác
            </Button>
          </div>
          {t ? (
            <div className="flex flex-col gap-6 sm:flex-row">
              <img
                src={t.qrUrl}
                alt="Mã QR chuyển khoản"
                width={240}
                height={240}
                className="mx-auto size-60 rounded-control bg-white object-contain"
              />
              <div className="flex-1">
                <dl className="space-y-2.5 text-sm">
                  <Detail label="Ngân hàng" value={t.bankName} />
                  <Detail label="Số tài khoản" value={t.accountNumber} />
                  <Detail label="Chủ tài khoản" value={t.accountName} />
                  <Detail label="Số tiền" value={vnd(o.amountVnd)} />
                  <Detail label="Nội dung" value={t.content} />
                </dl>
                <PartialNotice className="mt-4">
                  Giữ đúng nội dung chuyển khoản để được cộng credit.
                </PartialNotice>
                <p className="mt-4 text-sm text-fg-subtle">Đang chờ tiền về…</p>
              </div>
            </div>
          ) : (
            <>
              <PartialNotice>Chế độ thử nghiệm, không có giao dịch thật.</PartialNotice>
              {demo.isError && (
                <InlineError className="mt-3">
                  {errorText(demo.error, 'Không nạp được, vui lòng thử lại.')}
                </InlineError>
              )}
              <Button className="mt-4" loading={demo.isPending} onClick={() => demo.mutate()}>
                Nạp thử
              </Button>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="select-all text-right font-semibold text-fg">{value}</dd>
    </div>
  );
}
