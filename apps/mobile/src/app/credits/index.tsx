import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { OncePopup } from '@/components/once-popup';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  InlineError,
  LoadingState,
  Notice,
  Screen,
  SectionTitle,
  Txt,
} from '@/components/ui';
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
  useCredits,
  useCreditTransactions,
} from '@/features/credits/credits-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { relativeTime } from '@/lib/format';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/** Credit: số dư, gói nạp, đơn đang chờ và lịch sử cộng trừ. */
export default function CreditsScreen() {
  const p = usePalette();
  const credits = useCredits();
  const orders = useCreditOrders();
  const history = useCreditTransactions();
  const create = useCreateCreditOrder();
  const [error, setError] = useState<string | null>(null);
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const pending = orders.data?.orders.filter((o) => o.status === 'PENDING') ?? [];
  const refresh = () => Promise.all([credits.refetch(), orders.refetch(), history.refetch()]);

  async function buy(code: string) {
    setError(null);
    try {
      const order = await create.mutateAsync(code);
      router.push(routes.creditOrder(order.id));
    } catch (e) {
      setError(errorText(e, 'Không tạo được đơn nạp, vui lòng thử lại.'));
    }
  }

  if (credits.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={4} height={72} label="Đang tải credit" />
      </Screen>
    );
  if (!credits.data)
    return (
      <Screen width="reading" onRefresh={refresh}>
        <ErrorState
          title="Không tải được credit"
          description={errorText(credits.error, 'Vui lòng thử lại.')}
          detail={errorDetail(credits.error)}
          onRetry={() => void refresh()}
        />
      </Screen>
    );

  const { balance, costs, packages, topUpEnabled, mode } = credits.data;
  return (
    <Screen width="reading" onRefresh={refresh}>
      <Card style={{ gap: space.md }}>
        <View
          accessible
          accessibilityLabel={`Còn ${creditText(balance)}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
        >
          <Icon name="coins" size={28} color={p.coinIcon} weight="fill" />
          <Txt variant="title">{creditText(balance)}</Txt>
        </View>
        <Divider />
        <CostRow label="Tạo khoá học, gồm chương 1" cost={costs.COURSE} />
        <CostRow label="Tạo mỗi chương tiếp theo" cost={costs.UNIT} />
        <CostRow label="Tạo một bộ thẻ" cost={costs.FLASHCARDS} />
      </Card>

      {pending.length > 0 && (
        <View>
          <SectionTitle title="Đang chờ chuyển khoản" />
          <Card padded={false}>
            {pending.map((o, i) => (
              <View key={o.id}>
                {i > 0 && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Đơn ${creditText(o.credits)}, ${vnd(o.amountVnd)}. Mở để chuyển khoản`}
                  onPress={() => router.push(routes.creditOrder(o.id))}
                  style={styles.row}
                >
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong">{`${creditText(o.credits)} · ${vnd(o.amountVnd)}`}</Txt>
                    <Txt variant="caption" tone="subtle">
                      {relativeTime(o.createdAt)}
                    </Txt>
                  </View>
                  <Badge label={ORDER_STATUS[o.status]} tone="outline" />
                  <Icon name="chevron-right" size={18} color={p.fgSubtle} />
                </Pressable>
              </View>
            ))}
          </Card>
        </View>
      )}

      <View>
        <SectionTitle title="Nạp credit" />
        {!topUpEnabled ? (
          <Notice>Hiện chưa mở nạp credit.</Notice>
        ) : (
          <View style={{ gap: space.sm }}>
            {mode === 'demo' && (
              <OncePopup
                id="credit-demo"
                icon="coins"
                title="Chế độ thử nghiệm"
                message="Nạp credit ở đây không có giao dịch thật, bạn không bị trừ tiền."
              />
            )}
            {error && <InlineError>{error}</InlineError>}
            {packages.map((pack) => (
              <View
                key={pack.code}
                style={[styles.pack, { borderColor: p.line, backgroundColor: p.panel }]}
              >
                <Txt variant="bodyStrong" style={{ flex: 1 }}>
                  {creditText(pack.credits)}
                </Txt>
                <Button
                  label={vnd(pack.amountVnd)}
                  accessibilityLabel={`Nạp ${creditText(pack.credits)}, giá ${vnd(pack.amountVnd)}`}
                  loading={create.isPending && create.variables === pack.code}
                  disabled={create.isPending}
                  onPress={() => void buy(pack.code)}
                />
              </View>
            ))}
          </View>
        )}
      </View>

      <View>
        <SectionTitle title="Lịch sử" />
        {history.isLoading && <LoadingState rows={3} height={56} label="Đang tải lịch sử" />}
        {history.isError && (
          <ErrorState
            title="Không tải được lịch sử"
            description={errorText(history.error, 'Vui lòng thử lại.')}
            onRetry={() => void history.refetch()}
          />
        )}
        {history.data && items.length === 0 && <EmptyState compact title="Chưa có giao dịch nào" />}
        {items.length > 0 && (
          <Card padded={false}>
            {items.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider />}
                <View accessible style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong">{transactionTitle(t)}</Txt>
                    <Txt variant="caption" tone="subtle">
                      {`${relativeTime(t.createdAt)} · còn ${dots(t.balanceAfter)}`}
                    </Txt>
                  </View>
                  <Txt
                    variant="bodyStrong"
                    style={{ color: t.amount > 0 ? p.ok : p.fg, fontVariant: ['tabular-nums'] }}
                  >
                    {t.amount > 0 ? `+${dots(t.amount)}` : `−${dots(-t.amount)}`}
                  </Txt>
                </View>
              </View>
            ))}
          </Card>
        )}
        {history.hasNextPage && (
          <Button
            label="Xem thêm"
            variant="secondary"
            loading={history.isFetchingNextPage}
            onPress={() => void history.fetchNextPage()}
            style={{ marginTop: space.lg, alignSelf: 'center' }}
          />
        )}
      </View>
    </Screen>
  );
}

function CostRow({ label, cost }: { label: string; cost: number }) {
  return (
    <View accessible style={{ flexDirection: 'row', gap: space.md }}>
      <Txt variant="small" style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant="smallStrong">{creditText(cost)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  pack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderWidth: 1,
    borderRadius: radius.card,
  },
});
