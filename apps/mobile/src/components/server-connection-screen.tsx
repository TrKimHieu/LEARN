import { useEffect, useEffectEvent, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { apiFetch } from '@/lib/api-client';
import { useIsOnline } from '@/lib/offline/network';
import { setServerDisconnected, useServerDisconnected } from '@/lib/server-connection';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Chỉ che màn khi chưa vào được tài khoản. Đã đăng nhập thì mất mạng hay máy chủ hỏng vẫn học tiếp bằng dữ
 * liệu trên máy; `OfflineFrame` báo trạng thái.
 */
export function ServerConnectionScreen() {
  const { status, retry: retryAuth } = useAuth();
  const disconnected = useServerDisconnected();
  const p = usePalette();
  const blocked = disconnected && status !== 'authed';
  // Đã đăng nhập mà máy mất mạng thì khỏi hỏi: có mạng lại mới hỏi tiếp.
  const watching = useIsOnline() ? disconnected : blocked;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Check guests too: having no stored session does not prove the API is reachable.
  useEffect(() => {
    void apiFetch('/api/v1/health').catch(() => {});
  }, []);

  async function check() {
    await apiFetch('/api/v1/health');
    setServerDisconnected(false);
    if (status === 'offline') retryAuth();
  }

  // Có mạng lại thì tự vào tiếp, không bắt người dùng bấm.
  const recheck = useEffectEvent(() => void check().catch(() => undefined));
  useEffect(() => {
    if (!watching) return;
    const t = setInterval(recheck, 5000);
    return () => clearInterval(t);
  }, [watching]);

  const retry = async () => {
    setBusy(true);
    setError('');
    try {
      await check();
    } catch {
      setServerDisconnected(true);
      setError(tr('Vẫn chưa kết nối được.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={blocked}
      supportedOrientations={['portrait', 'landscape']}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={{ flex: 1, backgroundColor: p.app }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            padding: space.xl,
            gap: space.lg,
          }}
        >
          <Mascot state="alerting" size={88} />
          <Txt variant="heading" style={{ textAlign: 'center' }}>
            {tr('Không kết nối được máy chủ')}
          </Txt>
          <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
            {error || tr('Kiểm tra kết nối Internet rồi thử lại.')}
          </Txt>
        </ScrollView>
        <ActionBar>
          <View style={{ flex: 1 }}>
            <Button
              label={tr('Thử lại')}
              size="lg"
              fullWidth
              onPress={() => void retry()}
              loading={busy}
            />
          </View>
        </ActionBar>
      </View>
    </Modal>
  );
}
