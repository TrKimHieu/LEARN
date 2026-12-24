import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { confirmAction } from './dialog';

const DISCARD = {
  title: 'Bỏ thay đổi chưa lưu?',
  message: 'Nội dung vừa nhập sẽ mất.',
  confirmLabel: 'Bỏ thay đổi',
};
/** Đang làm bài dở. */
export const STOP_PRACTICE = {
  title: 'Dừng làm bài?',
  message: 'Các câu đã trả lời trong lượt này sẽ mất.',
  confirmLabel: 'Dừng',
};

export function confirmDiscard(text = DISCARD): Promise<boolean> {
  return confirmAction({ ...text, cancelLabel: 'Ở lại' });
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
