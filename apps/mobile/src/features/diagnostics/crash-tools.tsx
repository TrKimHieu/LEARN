import { Alert } from 'react-native';
import { Button } from '@/components/ui';
import { config } from '@/lib/config';
import { confirmAction } from '@/lib/dialog';
import { crashNatively, monitoringEnabled, reportError } from '@/lib/monitoring';

/** Kiểm tra đường gửi lỗi tới Sentry. Không có trong bản production. */
export function CrashTools() {
  if (!monitoringEnabled || config.environment === 'production') return null;
  return (
    <>
      <Button
        label="Gửi lỗi thử"
        variant="ghost"
        onPress={() => {
          const id = reportError(new Error('Controlled LEARN error'), 'test');
          Alert.alert('Đã tạo lỗi thử', `Event ID: ${id}`);
        }}
      />
      <Button
        label="Thử crash ứng dụng"
        variant="ghost"
        onPress={() =>
          void confirmAction({
            title: 'Làm ứng dụng dừng?',
            message: 'Ứng dụng sẽ đóng ngay.',
            confirmLabel: 'Crash',
          }).then((ok) => {
            if (ok) crashNatively();
          })
        }
      />
    </>
  );
}
