import { Alert } from 'react-native';
import { Button } from '@/components/ui';
import { config } from '@/lib/config';
import { confirmAction } from '@/lib/dialog';
import { crashNatively, monitoringEnabled, reportError } from '@/lib/monitoring';
import { tr } from '@/i18n';

/** Kiểm tra đường gửi lỗi tới Sentry. Không có trong bản production. */
export function CrashTools() {
  if (!monitoringEnabled || config.environment === 'production') return null;
  return (
    <>
      <Button
        label={tr('Gửi lỗi thử')}
        variant="ghost"
        onPress={() => {
          const id = reportError(new Error('Controlled LEARN error'), 'test');
          Alert.alert(tr('Đã tạo lỗi thử'), `Event ID: ${id}`);
        }}
      />
      <Button
        label={tr('Thử crash ứng dụng')}
        variant="ghost"
        onPress={() =>
          void confirmAction({
            title: tr('Làm ứng dụng dừng?'),
            message: tr('Ứng dụng sẽ đóng ngay.'),
            confirmLabel: tr('Crash'),
          }).then((ok) => {
            if (ok) crashNatively();
          })
        }
      />
    </>
  );
}
