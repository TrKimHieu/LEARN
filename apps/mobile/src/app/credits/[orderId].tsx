import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { OncePopup } from '@/components/once-popup';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import { creditText, vnd } from '@/features/credits/credit-text';
import {
  refreshCredits,
  useCreditOrder,
  useCredits,
  usePayDemoOrder,
} from '@/features/credits/credits-api';
import { saveQr } from '@/features/credits/save-qr';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { errorDetail, errorText } from '@/lib/api-client';
import { playFeedback } from '@/lib/feedback';
import { relativeTime } from '@/lib/format';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

/** Bảng chia sẻ của iOS có mục lưu ảnh, của Android thì không. */
const SAVE_LABEL = Platform.OS === 'ios' ? 'Lưu hoặc gửi mã QR' : 'Gửi mã QR';

/** Một đơn nạp: mã QR và thông tin chuyển khoản, tự đổi sang "đã nạp" khi tiền về. */
export default function CreditOrderScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const client = useQueryClient();
  const order = useCreditOrder(orderId);
  const demo = usePayDemoOrder(orderId);
  const balance = useCredits().data?.balance;
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const status = order.data?.status;
  const paid = status === 'PAID';

  // Tiền về trong lúc đang chờ: báo cho biết, số dư và lịch sử ở màn trước cũng phải mới.
  const waited = useRef(false);
  useEffect(() => {
    if (status && !paid) waited.current = true;
    if (!paid) return;
    if (waited.current) playFeedback('finish');
    void refreshCredits(client);
  }, [status, paid, client]);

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
      <View style={{ flex: 1 }}>
        <Screen width="reading">
          <View style={styles.center} accessibilityLiveRegion="polite">
            <Mascot state={paid ? 'celebrate' : 'idle'} size={96} />
            <Txt variant="heading">
              {paid ? `Đã nạp ${creditText(o.credits)}` : 'Đơn nạp đã hết hạn'}
            </Txt>
            <Txt tone="subtle" style={{ textAlign: 'center' }}>
              {paid
                ? balance !== undefined && `Số dư: ${creditText(balance)}`
                : o.mode === 'live' &&
                  'Đã chuyển đúng số tiền và nội dung thì credit vẫn được cộng khi tiền về.'}
            </Txt>
          </View>
          {!paid && o.mode === 'live' && (
            <Card padded={false}>
              <Detail label="Mã đơn" value={o.code} copy={o.code} />
            </Card>
          )}
        </Screen>
        <ActionBar>
          <Button
            label={paid ? 'Xong' : 'Tạo đơn mới'}
            size="lg"
            style={{ flex: 1 }}
            onPress={() => {
              if (!router.canGoBack()) router.replace(routes.credits);
              // Nạp xong: bỏ qua cả màn Credit, về thẳng chỗ đang làm dở.
              else if (paid) router.dismiss(2);
              else router.back();
            }}
          />
        </ActionBar>
      </View>
    );

  const t = o.transfer;

  async function onSave(url: string) {
    setSaveFailed(false);
    setSaving(true);
    try {
      await saveQr(url, o.code);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen width="reading" onRefresh={() => order.refetch()}>
        <Card style={{ gap: space.md }}>
          <Txt variant="heading" style={{ textAlign: 'center' }}>
            {`${creditText(o.credits)} · ${vnd(o.amountVnd)}`}
          </Txt>
          {t &&
            (qrFailed ? (
              <Button
                label="Tải lại mã QR"
                icon="retry"
                variant="secondary"
                onPress={() => setQrFailed(false)}
              />
            ) : (
              <Image
                source={{ uri: t.qrUrl }}
                style={styles.qr}
                resizeMode="contain"
                accessibilityLabel="Mã QR chuyển khoản"
                onError={() => setQrFailed(true)}
              />
            ))}
          <Txt
            variant="small"
            tone="subtle"
            accessibilityLiveRegion="polite"
            style={{ textAlign: 'center' }}
          >
            {`${t ? 'Đang chờ tiền về… ' : ''}Đơn hết hạn ${relativeTime(o.expiresAt)}`}
          </Txt>
        </Card>
        {t && (
          <Card padded={false}>
            <Detail label="Chuyển tới" value={`${t.bankName} · ${t.accountName}`} />
            <Divider />
            <Detail label="Số tài khoản" value={t.accountNumber} copy={t.accountNumber} />
            <Divider />
            <Detail label="Số tiền" value={vnd(o.amountVnd)} copy={String(o.amountVnd)} />
            <Divider />
            <Detail label="Nội dung" value={t.content} copy={t.content} />
          </Card>
        )}
        {t ? (
          <OncePopup
            id="credit-transfer"
            icon="alert"
            title="Chuyển đúng số tiền và nội dung"
            message="Sai một trong hai thì credit không được cộng tự động."
          />
        ) : (
          <OncePopup
            id="credit-demo"
            icon="coins"
            title="Chế độ thử nghiệm"
            message="Nạp credit ở đây không có giao dịch thật, bạn không bị trừ tiền."
          />
        )}
      </Screen>
      <ActionBar>
        <View style={{ flex: 1, gap: space.sm }}>
          {saveFailed && <InlineError>Chưa lấy được mã QR, vui lòng thử lại.</InlineError>}
          {demo.isError && (
            <InlineError>{errorText(demo.error, 'Không nạp được, vui lòng thử lại.')}</InlineError>
          )}
          {t ? (
            <Button
              label={SAVE_LABEL}
              icon="share"
              size="lg"
              fullWidth
              loading={saving}
              onPress={() => void onSave(t.qrUrl)}
            />
          ) : (
            <Button
              label="Nạp thử"
              icon="coins"
              size="lg"
              fullWidth
              loading={demo.isPending}
              onPress={() => demo.mutate()}
            />
          )}
        </View>
      </ActionBar>
    </View>
  );
}

/** Một dòng thông tin chuyển khoản; có `copy` thì bấm cả dòng để chép. */
function Detail({ label, value, copy }: { label: string; value: string; copy?: string }) {
  const p = usePalette();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <Pressable
      disabled={!copy}
      accessibilityRole={copy ? 'button' : 'text'}
      accessibilityLabel={copy ? `Sao chép ${label.toLowerCase()}` : `${label}: ${value}`}
      accessibilityValue={copy ? { text: copied ? 'Đã chép' : value } : undefined}
      onPress={() =>
        void Clipboard.setStringAsync(copy!).then(() => {
          playFeedback('select');
          setCopied(true);
        })
      }
      style={({ pressed }) => [styles.detail, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={{ flex: 1 }}>
        <Txt variant="caption" tone="subtle">
          {label}
        </Txt>
        <Txt variant="bodyStrong">{value}</Txt>
      </View>
      {copied && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          Đã chép
        </Txt>
      )}
      {copy && <Icon name={copied ? 'check' : 'copy'} size={20} color={p.fg} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  qr: {
    width: 240,
    height: 240,
    alignSelf: 'center',
    borderRadius: radius.control,
    backgroundColor: '#ffffff',
  },
  detail: {
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
});
