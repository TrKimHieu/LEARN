import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { InlineError, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { AuthLink } from './auth-shell';
import { tr } from '@/i18n';

const WAIT_S = 30;

/**
 * Xin mã mới ngay tại màn nhập mã. Phải chờ 30 giây sau mỗi lần gửi: mã mới làm mã trong thư trước
 * mất hiệu lực, bấm sớm thì thư đang tới thành vô dụng.
 */
export function ResendCode({ onResend }: { onResend: () => Promise<unknown> }) {
  const [now, setNow] = useState(Date.now);
  // Mốc giờ, không đếm lùi: người dùng sang app thư thì đồng hồ của app dừng.
  const [until, setUntil] = useState(() => Date.now() + WAIT_S * 1000);
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const left = Math.min(WAIT_S, Math.ceil((until - now) / 1000));
  const waiting = left > 0;

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  async function resend() {
    setFailure(null);
    setSending(true);
    try {
      await onResend();
      const at = Date.now();
      setNow(at);
      setUntil(at + WAIT_S * 1000);
      setResent(true);
    } catch (err) {
      setFailure(err);
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={{ gap: space.xs }}>
      {resent && waiting && (
        <Txt
          variant="small"
          tone="subtle"
          accessibilityLiveRegion="polite"
          style={{ textAlign: 'center' }}
        >
          {tr('Đã gửi mã mới. Xem cả thư mục Spam.')}
        </Txt>
      )}
      {Boolean(failure) && (
        <InlineError>{errorText(failure, tr('Chưa gửi được mã, vui lòng thử lại.'))}</InlineError>
      )}
      <AuthLink
        lead={tr('Không nhận được thư?')}
        label={
          sending ? tr('Đang gửi…') : waiting ? tr('Gửi lại sau {0} giây', left) : tr('Gửi lại mã')
        }
        onPress={sending || waiting ? undefined : () => void resend()}
      />
    </View>
  );
}
