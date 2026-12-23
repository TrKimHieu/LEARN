import { Linking } from 'react-native';
import { Button, InlineError } from '@/components/ui';
import type { useDictation } from '@/lib/dictation';

/** Lỗi của nút micro; quyền bị chặn hẳn thì hệ điều hành không hỏi lại nên phải mở Cài đặt. */
export function DictationError({ dictation: d }: { dictation: ReturnType<typeof useDictation> }) {
  if (!d.error) return null;
  return (
    <>
      <InlineError>{d.error}</InlineError>
      {d.needsSettings && (
        <Button label="Mở Cài đặt" variant="secondary" onPress={() => void Linking.openSettings()} />
      )}
    </>
  );
}
