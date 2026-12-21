import { Alert, Linking } from 'react-native';
import { Card, Segmented, Txt } from '@/components/ui';
import { space } from '@/theme/tokens';
import { REMINDER_HOUR, useReviewReminder } from '../reminder';

/** Công tắc nhắc ôn trong Cài đặt (W3). */
export function ReminderToggle() {
  const r = useReviewReminder();
  return (
    <Card style={{ gap: space.md }}>
      <Txt variant="heading">{`Nhắc học lúc ${REMINDER_HOUR}:00`}</Txt>
      <Segmented
        label="Nhắc học"
        value={r.enabled ? 'on' : 'off'}
        options={
          [
            { value: 'off', label: 'Tắt' },
            { value: 'on', label: 'Bật' },
          ] as const
        }
        onChange={async (v) => {
          // Người dùng từ chối quyền thì công tắc tự về Tắt; phải nói vì sao.
          if (!(await r.set(v === 'on')) && v === 'on') {
            Alert.alert('Chưa được phép thông báo', undefined, [
              { text: 'Huỷ', style: 'cancel' },
              { text: 'Mở Cài đặt', onPress: () => void Linking.openSettings() },
            ]);
          }
        }}
      />
    </Card>
  );
}
