import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { OncePopup } from '@/components/once-popup';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import { creditText, vnd } from '@/features/credits/credit-text';
import { refreshCredits, useCreditOrder, usePayDemoOrder } from '@/features/credits/credits-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { radius, space } from '@/theme/tokens';

/** Một đơn nạp: mã QR và thông tin chuyển khoản, tự đổi sang "đã nạp" khi tiền về. */
export default function CreditOrderScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const client = useQueryClient();
  const order = useCreditOrder(orderId);
  const demo = usePayDemoOrder(orderId);
  const paid = order.data?.status === 'PAID';

  // Tiền về trong lúc đang chờ: số dư và lịch sử ở màn trước cũng phải mới.
  useEffect(() => {
    if (paid) void refreshCredits(client);
  }, [paid, client]);

  if (order.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={2} height={160} label="Đang tải đơn nạp" />
      </Screen>
    );
  if (!order.data)
    return (
      <Screen width="reading">
        <ErrorState
          title="Không tải được đơn nạp"
          description={errorText(order.error, 'Vui lòng thử lại.')}
          detail={errorDetail(order.error)}
          onRetry={() => void order.refetch()}
        />
      </Screen>
    );

  const o = order.data;
  if (o.status !== 'PENDING')
    return (
      <Screen width="reading">
        <Card>
          <View style={styles.center} accessibilityLiveRegion="polite">
            <Mascot state={paid ? 'celebrate' : 'idle'} size={96} />
            <Txt variant="heading">
              {paid ? `Đã nạp ${creditText(o.credits)}` : 'Đơn nạp đã hết hạn'}
            </Txt>
            <Button
              label={paid ? 'Xong' : 'Tạo đơn mới'}
              onPress={() => (router.canGoBack() ? router.back() : router.replace(routes.credits))}
            />
          </View>
        </Card>
      </Screen>
    );

  const t = o.transfer;
  return (
    <Screen width="reading" onRefresh={() => order.refetch()}>
      <Card style={{ gap: space.md }}>
        <Txt variant="heading">{`${creditText(o.credits)} · ${vnd(o.amountVnd)}`}</Txt>
        {t ? (
          <>
            <Image
              source={{ uri: t.qrUrl }}
              style={styles.qr}
              resizeMode="contain"
              accessibilityLabel="Mã QR chuyển khoản"
            />
            <Button
              label="Mở ảnh mã QR để lưu"
              icon="link"
              variant="secondary"
              onPress={() => void Linking.openURL(t.qrUrl)}
            />
            <Divider />
            <Detail label="Ngân hàng" value={t.bankName} />
            <Detail label="Số tài khoản" value={t.accountNumber} />
            <Detail label="Chủ tài khoản" value={t.accountName} />
            <Detail label="Số tiền" value={vnd(o.amountVnd)} />
            <Detail label="Nội dung" value={t.content} />
            {/* Liên quan tới tiền: mỗi đơn nhắc lại một lần. */}
            <OncePopup
              id={`credit-transfer.${o.id}`}
              icon="alert"
              title="Giữ đúng nội dung chuyển khoản"
              message={`Ghi đúng "${t.content}". Sai nội dung thì credit không được cộng tự động.`}
            />
            <Txt
              variant="small"
              tone="subtle"
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center' }}
            >
              Đang chờ tiền về…
            </Txt>
          </>
        ) : (
          <>
            <OncePopup
              id="credit-demo"
              icon="coins"
              title="Chế độ thử nghiệm"
              message="Nạp credit ở đây không có giao dịch thật, bạn không bị trừ tiền."
            />
            {demo.isError && (
              <InlineError>
                {errorText(demo.error, 'Không nạp được, vui lòng thử lại.')}
              </InlineError>
            )}
            <Button
              label="Nạp thử"
              icon="coins"
              loading={demo.isPending}
              onPress={() => demo.mutate()}
            />
          </>
        )}
      </Card>
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Txt variant="small" tone="subtle">
        {label}
      </Txt>
      {/* Giữ để sao chép vào app ngân hàng. */}
      <Txt variant="bodyStrong" selectable style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.md, paddingVertical: space.lg },
  qr: {
    width: 240,
    height: 240,
    alignSelf: 'center',
    borderRadius: radius.control,
    backgroundColor: '#ffffff',
  },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
