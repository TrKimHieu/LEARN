import { useEffect, useState } from 'react';
import { Modal, ScrollView } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { apiFetch } from '@/lib/api-client';
import { setServerDisconnected, useServerDisconnected } from '@/lib/server-connection';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

/**
 * Chỉ che màn khi chưa vào được tài khoản. Đã đăng nhập thì mất mạng hay máy chủ hỏng vẫn học tiếp bằng dữ
 * liệu trên máy; `OfflinePill` báo trạng thái.
 */
export function ServerConnectionScreen() {
  const { status, retry: retryAuth } = useAuth();
  const disconnected = useServerDisconnected();
  const p = usePalette();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Check guests too: having no stored session does not prove the API is reachable.
  useEffect(() => {
    void apiFetch('/api/v1/health').catch(() => {});
  }, []);

  const retry = async () => {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/v1/health');
      setServerDisconnected(false);
      if (status === 'offline') retryAuth();
    } catch {
      setServerDisconnected(true);
      setError('Vẫn chưa kết nối được với server. Vui lòng thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={disconnected && status !== 'authed'}
      supportedOrientations={['portrait', 'landscape']}
      animationType="fade"
      onRequestClose={() => {}}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: p.app }}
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
          Không kết nối được máy chủ
        </Txt>
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          Kiểm tra kết nối Internet rồi thử lại.
        </Txt>
        <Button
          label="Thử lại"
          onPress={() => void retry()}
          loading={busy}
        />
        {error ? (
          <Txt variant="small" style={{ textAlign: 'center' }}>
            {error}
          </Txt>
        ) : null}
      </ScrollView>
    </Modal>
  );
}
