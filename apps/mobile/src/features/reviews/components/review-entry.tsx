import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import {
  Button,
  InlineError,
  LinkRow,
  MenuGroup,
  MenuItem,
  Sheet,
  SHEET_CLOSE_MS,
} from '@/components/ui';
import { TimeWheel, hourText } from '@/components/ui/time-wheel';
import { usePatchPrefs, usePrefs } from '@/features/learning/path/path-api';
import { REMINDER_HOUR, useReviewReminder } from '../reminder';
import { tr } from '@/i18n';

/** Khớp `reminderHourSchema` (5–23). */
const HOURS = Array.from({ length: 19 }, (_, i) => i + 5);

/** Hàng "Nhắc học" (đặt trong `Card`): bấm vào chọn giờ hoặc tắt (W3, spec §4 5.2). */
export function ReminderToggle() {
  const r = useReviewReminder();
  const hour = usePrefs().data?.reminderHour ?? REMINDER_HOUR;
  const patch = usePatchPrefs();
  const [picking, setPicking] = useState(false);
  /** Giờ đang cuộn tới, chưa lưu. */
  const [picked, setPicked] = useState<number | null>(null);

  async function turn(on: boolean) {
    // Người dùng từ chối quyền thì vẫn là Tắt; phải nói vì sao.
    if (!(await r.set(on)) && on) {
      Alert.alert(tr('Chưa được phép thông báo'), undefined, [
        { text: tr('Huỷ'), style: 'cancel' },
        { text: tr('Mở Cài đặt'), onPress: () => void Linking.openSettings() },
      ]);
    }
  }
  // Hộp thoại xin quyền chỉ hiện được sau khi bảng đã đóng hẳn (iOS).
  const choose = (on: boolean) => {
    setPicking(false);
    setTimeout(() => void turn(on), SHEET_CLOSE_MS);
  };

  return (
    <>
      <LinkRow
        icon="clock"
        label={tr('Nhắc học')}
        note={r.enabled ? hourText(hour) : tr('Tắt')}
        onPress={() => {
          setPicked(null);
          setPicking(true);
        }}
      />
      {patch.isError && (
        <InlineError>{tr('Không lưu được giờ nhắc, vui lòng thử lại.')}</InlineError>
      )}
      <Sheet open={picking} onClose={() => setPicking(false)} title={tr('Giờ nhắc học')}>
        <TimeWheel hours={HOURS} value={hour} onChange={setPicked} />
        <Button
          label={tr('Nhắc lúc {0}', hourText(picked ?? hour))}
          size="lg"
          fullWidth
          onPress={() => {
            patch.mutate({ reminderHour: picked ?? hour });
            choose(true);
          }}
        />
        {r.enabled && (
          <MenuGroup>
            <MenuItem icon="prohibit" label={tr('Tắt nhắc học')} onPress={() => choose(false)} />
          </MenuGroup>
        )}
      </Sheet>
    </>
  );
}
