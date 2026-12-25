import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { OncePopup } from '@/components/once-popup';
import {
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
import { creditText, dots, transactionTitle, vnd } from '@/features/credits/credit-text';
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
import { tr } from '@/i18n';

/** Đơn hết hạn còn hiện chừng này: người đã chuyển tiền phải tìm lại được mã đơn. */
const EXPIRED_SHOWN_MS = 7 * 24 * 60 * 60 * 1000;

/** Credit: số dư, gói nạp, đơn đang chờ và lịch sử cộng trừ. */
export default function CreditsScreen() {
  const p = usePalette();
  const credits = useCredits();
  const orders = useCreditOrders();
  const history = useCreditTransactions();
  const create = useCreateCreditOrder();
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const [openedAt] = useState(Date.now);
  // Chế độ thử nghiệm không có tiền thật nên đơn hết hạn không còn ý nghĩa.
  const showExpired = credits.data?.mode === 'live';
  const pending =
    orders.data?.orders.filter(
      (o) =>
        o.status === 'PENDING' ||
        (showExpired &&
          o.status === 'EXPIRED' &&
          openedAt - Date.parse(o.expiresAt) < EXPIRED_SHOWN_MS),
    ) ?? [];
  const refresh = () => Promise.all([credits.refetch(), orders.refetch(), history.refetch()]);

  async function buy(code: string) {
    setError(null);
    try {
      const order = await create.mutateAsync(code);
      router.push(routes.creditOrder(order.id));
    } catch (e) {
      setError({ code, text: errorText(e, tr('Không tạo được đơn nạp, vui lòng thử lại.')) });
    }
  }

  if (credits.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={4} height={72} label={tr('Đang tải credit')} />
      </Screen>
    );
  if (!credits.data)
    return (
      <Screen width="reading" onRefresh={refresh}>
        <ErrorState
          title={tr('Không tải được credit')}
          description={errorText(credits.error, tr('Vui lòng thử lại.'))}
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
          accessibilityLabel={tr('Còn {0}', creditText(balance))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
        >
          <Icon name="coins" size={28} color={p.coinIcon} weight="fill" />
          <Txt variant="title">{creditText(balance)}</Txt>
        </View>
        <Divider />
        <CostRow label={tr('Tạo khoá học, gồm chương 1')} cost={costs.COURSE} />
        <CostRow label={tr('Tạo mỗi chương tiếp theo')} cost={costs.UNIT} />
        <CostRow label={tr('Tạo một bộ thẻ')} cost={costs.FLASHCARDS} />
      </Card>

      {pending.length > 0 && (
        <View>
          <SectionTitle title={tr('Đơn chưa nhận được tiền')} />
          <Card padded={false}>
            {pending.map((o, i) => (
              <View key={o.id}>
                {i > 0 && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr(
                    'Đơn {0}, {1}. Mở để chuyển khoản',
                    creditText(o.credits),
                    vnd(o.amountVnd),
                  )}
                  onPress={() => router.push(routes.creditOrder(o.id))}
                  style={styles.row}
                >
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong">{`${creditText(o.credits)} · ${vnd(o.amountVnd)}`}</Txt>
                    <Txt variant="caption" tone="subtle">
                      {tr('Hết hạn {0}', relativeTime(o.expiresAt))}
                    </Txt>
                  </View>
                  <Icon name="chevron-right" size={18} color={p.fgSubtle} />
                </Pressable>
              </View>
            ))}
          </Card>
        </View>
      )}

      <View>
        <SectionTitle title={tr('Nạp credit')} />
        {!topUpEnabled ? (
          <Notice>{tr('Hiện chưa mở nạp credit.')}</Notice>
        ) : (
          <View style={{ gap: space.sm }}>
            {mode === 'demo' && (
              <OncePopup
                id="credit-demo"
                icon="coins"
                title={tr('Chế độ thử nghiệm')}
                message={tr('Nạp credit ở đây không có giao dịch thật, bạn không bị trừ tiền.')}
              />
            )}
            {packages.map((pack) => (
              <View key={pack.code} style={{ gap: space.sm }}>
                {/* Cả hàng bấm được; nút giá giữ vai trò cho trình đọc màn hình. */}
                <Pressable
                  accessible={false}
                  disabled={create.isPending}
                  onPress={() => void buy(pack.code)}
                  style={[styles.pack, { borderColor: p.line, backgroundColor: p.panel }]}
                >
                  <View style={{ flex: 1 }}>
                    <Txt variant="bodyStrong">{creditText(pack.credits)}</Txt>
                    {/* 1 credit = 1đ: phần dôi ra là quà của gói. */}
                    {pack.credits > pack.amountVnd && (
                      <Txt variant="small" style={{ color: p.ok }}>
                        {tr('Tặng {0}', dots(pack.credits - pack.amountVnd))}
                      </Txt>
                    )}
                  </View>
                  <Button
                    label={vnd(pack.amountVnd)}
                    accessibilityLabel={tr(
                      'Nạp {0}, giá {1}',
                      creditText(pack.credits),
                      vnd(pack.amountVnd),
                    )}
                    loading={create.isPending && create.variables === pack.code}
                    disabled={create.isPending}
                    onPress={() => void buy(pack.code)}
                  />
                </Pressable>
                {error?.code === pack.code && <InlineError>{error.text}</InlineError>}
              </View>
            ))}
          </View>
        )}
      </View>

      <View>
        <SectionTitle title={tr('Lịch sử')} />
        {history.isLoading && <LoadingState rows={3} height={56} label={tr('Đang tải lịch sử')} />}
        {!history.data && !history.isLoading && (
          <ErrorState
            title={tr('Không tải được lịch sử')}
            description={errorText(history.error, tr('Vui lòng thử lại.'))}
            onRetry={() => void history.refetch()}
          />
        )}
        {history.data && items.length === 0 && (
          <EmptyState compact title={tr('Chưa có giao dịch nào')} />
        )}
        {items.length > 0 && (
          <Card padded={false}>
            {items.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider />}
                <View accessible style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong">{transactionTitle(t)}</Txt>
                    <Txt variant="caption" tone="subtle">
                      {tr('{0} · còn {1}', relativeTime(t.createdAt), dots(t.balanceAfter))}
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
            label={tr('Xem thêm')}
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
