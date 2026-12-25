import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { confirmAction } from './dialog';
import { tr } from '@/i18n';

const DISCARD = {
  title: tr('Bỏ thay đổi chưa lưu?'),
  message: tr('Nội dung vừa nhập sẽ mất.'),
  confirmLabel: tr('Bỏ thay đổi'),
};
/** Đang làm bài dở. */
export const STOP_PRACTICE = {
  title: tr('Dừng làm bài?'),
  message: tr('Các câu đã trả lời trong lượt này sẽ mất.'),
  confirmLabel: tr('Dừng'),
};

export function confirmDiscard(text = DISCARD): Promise<boolean> {
  return confirmAction({ ...text, cancelLabel: tr('Ở lại') });
}

/** Chặn rời màn (nút lùi, vuốt lùi, đóng modal) khi `dirty`, hỏi trước khi bỏ. */
export function useUnsavedGuard(dirty: boolean, text = DISCARD) {
  const navigation = useNavigation();
  // Phải tắt chặn trước rồi mới rời màn: gửi lại hành động khi còn chặn thì hộp hỏi hiện mãi.
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0] | null>(null);
  usePreventRemove(dirty && !leaving, ({ data }) => {
    void confirmDiscard(text).then((ok) => {
      if (ok) setLeaving(data.action);
    });
  });
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);
}
