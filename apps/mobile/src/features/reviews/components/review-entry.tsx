import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Segmented, Txt } from '@/components/ui';
import { space } from '@/theme/tokens';
import { REMINDER_HOUR, useReviewReminder } from '../reminder';
import { useReviewQueue } from '../reviews-api';

/** Công tắc nhắc ôn trong Cài đặt (W3). */
export function ReminderToggle() {
  const r = useReviewReminder();
  return (
    <Card style={{ gap: space.md }}>
      <Txt variant="heading">Nhắc học</Txt>
      <Txt variant="small" tone="subtle">
        Thông báo lúc {REMINDER_HOUR}:00 khi hôm nay còn việc chưa xong. Cần cho phép thông báo trên
        máy này.
      </Txt>
      <Segmented
        label="Nhắc học"
        value={r.enabled ? 'on' : 'off'}
        options={
          [
            { value: 'off', label: 'Tắt' },
            { value: 'on', label: 'Bật' },
          ] as const
        }
        onChange={(v) => void r.set(v === 'on')}
      />
    </Card>
  );
}
