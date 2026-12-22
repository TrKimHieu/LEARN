import { useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { Button, Card, InlineError, Segmented, Sheet, Txt } from '@/components/ui';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { space } from '@/theme/tokens';
import { REMINDER_HOUR, useReviewReminder } from '../reminder';

/** Khớp `reminderHourSchema` (5–23). */
const HOURS = Array.from({ length: 19 }, (_, i) => i + 5);
const hourText = (h: number) => `${String(h).padStart(2, '0')}:00`;

/** Công tắc và giờ nhắc học trong Cài đặt (W3, spec §4 5.2). */
export function ReminderToggle() {
  const r = useReviewReminder();
  const hour = usePrefs().data?.reminderHour ?? REMINDER_HOUR;
  const patch = usePatchPrefs();
  const [picking, setPicking] = useState(false);
  return (
    <Card style={{ gap: space.md }}>
      <Txt variant="heading">{`Nhắc học lúc ${hourText(hour)}`}</Txt>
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
      {r.enabled && (
        <Button
          label="Đổi giờ nhắc"
          icon="clock"
          variant="secondary"
          onPress={() => setPicking(true)}
        />
      )}
      {patch.isError && <InlineError>Không lưu được giờ nhắc, vui lòng thử lại.</InlineError>}
      <Sheet open={picking} onClose={() => setPicking(false)} title="Giờ nhắc học">
        <View style={styles.hours}>
          {HOURS.map((h) => (
            <View key={h} style={styles.hour}>
              <Button
                label={hourText(h)}
                size="sm"
                fullWidth
                variant={h === hour ? 'primary' : 'secondary'}
                onPress={() => {
                  setPicking(false);
                  patch.mutate({ reminderHour: h });
                }}
              />
            </View>
          ))}
        </View>
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hour: { width: '23%' },
});
