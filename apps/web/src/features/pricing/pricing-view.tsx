'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import {
  creditText,
  dots,
  ORDER_STATUS,
  transactionTitle,
  vnd,
} from '@/features/credits/credit-text';
import {
  useCreateCreditOrder,
  useCreditOrders,
  useCreditPricing,
  useCredits,
  useCreditTransactions,
} from '@/features/credits/credits-api';
import { OrderPanel } from '@/features/credits/order-panel';
import { Brand } from '@/features/shell/brand';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  InlineError,
  PartialNotice,
  Skeleton,
} from '@/components/ui';
import { errorDetail, errorText } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { usePageTitle } from '@/lib/use-page-title';

/** Bảng giá credit công khai: khách xem giá, người đã đăng nhập nạp và xem lịch sử tại chỗ. */
export function PricingView() {
  usePageTitle('Credit');
  const { status } = useAuth();
  const authed = status === 'authed';
  const credits = useCredits(authed);
  const pricing = useCreditPricing(status === 'guest');
  const create = useCreateCreditOrder();
  const [orderId, setOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(code: string) {
    setError(null);
    try {
      setOrderId((await create.mutateAsync(code)).id);
    } catch (err) {
      setError(errorText(err, 'Không tạo được đơn nạp, vui lòng thử lại.'));
    }
  }

  const own = authed ? credits.data : undefined;
  const data = own ?? pricing.data;
  const failed = authed ? credits : pricing;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-10 flex items-center justify-between gap-4">
        <Link href={authed ? '/dashboard' : '/login'} className="rounded-md focus-ring">
          <Brand />
        </Link>
        {authed ? (
          <ButtonLink href="/dashboard" variant="ghost" size="sm">
            Về trang học
          </ButtonLink>
        ) : (
          status === 'guest' && (
            <ButtonLink href="/login?next=/pricing" variant="secondary" size="sm">
              Đăng nhập
            </ButtonLink>
          )
        )}
      </header>

      <h1 className="font-display text-3xl font-semibold text-fg sm:text-4xl">Credit</h1>

      {!data && !failed.isError && <Skeleton className="mt-8 h-64 rounded-card" />}
      {!data && failed.isError && (
        <ErrorState
          className="mt-8"
          title="Không tải được bảng giá"
          description={errorText(failed.error, 'Vui lòng thử lại.')}
          detail={errorDetail(failed.error)}
          onRetry={() => void failed.refetch()}
        />
      )}

      {data && (
        <>
          <Card className="mt-8">
            {own && (
              <p className="mb-5 border-b border-line pb-5 text-3xl font-semibold tabular-nums text-fg">
                {creditText(own.balance)}
              </p>
            )}
            <dl className="space-y-2 text-sm">
              <Cost label="Tạo khóa học, gồm chương 1" cost={data.costs.COURSE} />
              <Cost label="Tạo mỗi chương tiếp theo" cost={data.costs.UNIT} />
              <Cost label="Tạo một bộ thẻ" cost={data.costs.FLASHCARDS} />
            </dl>
          </Card>

          {orderId ? (
            <OrderPanel key={orderId} orderId={orderId} onClose={() => setOrderId(null)} />
          ) : (
            <section aria-labelledby="packages" className="mt-10">
              <h2 id="packages" className="text-lg font-semibold text-fg">
                Nạp credit
              </h2>
              {own && !own.topUpEnabled ? (
                <PartialNotice className="mt-4">Hiện chưa mở nạp credit.</PartialNotice>
              ) : (
                <>
                  {own?.mode === 'demo' && (
                    <PartialNotice className="mt-4">
                      Chế độ thử nghiệm, không có giao dịch thật.
                    </PartialNotice>
                  )}
                  {error && <InlineError className="mt-4">{error}</InlineError>}
                  <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {data.packages.map((pack) => (
                      <li key={pack.code}>
                        <Card className="flex flex-col gap-4">
                          <p className="text-2xl font-semibold tabular-nums text-fg">
                            {creditText(pack.credits)}
                          </p>
                          {authed ? (
                            <Button
                              fullWidth
                              aria-label={`Nạp ${creditText(pack.credits)}, giá ${vnd(pack.amountVnd)}`}
                              loading={create.isPending && create.variables === pack.code}
                              disabled={create.isPending}
                              onClick={() => void buy(pack.code)}
                            >
                              {vnd(pack.amountVnd)}
                            </Button>
                          ) : (
                            <ButtonLink href="/login?next=/pricing" fullWidth>
                              {vnd(pack.amountVnd)}
                            </ButtonLink>
                          )}
                        </Card>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}

          {authed && !orderId && <PendingOrders onOpen={setOrderId} />}
          {authed && <History />}
        </>
      )}
    </div>
  );
}

function Cost({ label, cost }: { label: string; cost: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="font-semibold tabular-nums text-fg">{creditText(cost)}</dd>
    </div>
  );
}

function PendingOrders({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useCreditOrders();
  const pending = data?.orders.filter((o) => o.status === 'PENDING') ?? [];
  if (pending.length === 0) return null;
  return (
    <section aria-labelledby="pending" className="mt-10">
      <h2 id="pending" className="text-lg font-semibold text-fg">
        Đang chờ chuyển khoản
      </h2>
      <Card padded={false} className="mt-4 divide-y divide-line">
        {pending.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center gap-3 px-6 py-3 text-sm">
            <p className="flex-1 font-medium tabular-nums text-fg">
              {creditText(o.credits)} · {vnd(o.amountVnd)}
            </p>
            <Badge tone="neutral">{ORDER_STATUS[o.status]}</Badge>
            <Button size="sm" variant="secondary" onClick={() => onOpen(o.id)}>
              Xem mã QR
            </Button>
          </div>
        ))}
      </Card>
    </section>
  );
}

function History() {
  const history = useCreditTransactions();
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section aria-labelledby="history" className="mt-10">
      <h2 id="history" className="mb-4 text-lg font-semibold text-fg">
        Lịch sử
      </h2>
      {history.isLoading && <Skeleton className="h-32 rounded-card" />}
      {history.isError && (
        <ErrorState
          title="Không tải được lịch sử"
          description={errorText(history.error, 'Vui lòng thử lại.')}
          onRetry={() => void history.refetch()}
        />
      )}
      {history.data && items.length === 0 && (
        <EmptyState size="compact" title="Chưa có giao dịch nào" />
      )}
      {items.length > 0 && (
        <Card padded={false} className="divide-y divide-line">
          {items.map((t) => (
            <div key={t.id} className="flex items-center gap-4 px-6 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg">{transactionTitle(t)}</p>
                <p className="text-xs text-fg-subtle">
                  {formatDate(t.createdAt)} · còn {dots(t.balanceAfter)}
                </p>
              </div>
              <p className={`font-semibold tabular-nums ${t.amount > 0 ? 'text-ok' : 'text-fg'}`}>
                {t.amount > 0 ? `+${dots(t.amount)}` : `−${dots(-t.amount)}`}
              </p>
            </div>
          ))}
        </Card>
      )}
      {history.hasNextPage && (
        <Button
          className="mt-4"
          variant="secondary"
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          Xem thêm
          <Icon name="chevron-down" size={15} />
        </Button>
      )}
    </section>
  );
}
