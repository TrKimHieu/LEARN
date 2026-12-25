import { useCallback, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { tr } from '@/i18n';

// Expo Go không có module native này: import thẳng sẽ ném lỗi và làm crash cả route.
const speech: typeof import('expo-speech-recognition') | null = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech-recognition');
  } catch {
    return null;
  }
})();
const useSpeechRecognitionEvent = speech?.useSpeechRecognitionEvent ?? (() => {});

/** Ghép chữ đọc được vào sau phần đã gõ (không ghi đè chữ người dùng). */
export function joinDictation(base: string, spoken: string): string {
  const b = base.trimEnd();
  const s = spoken.trim();
  return !s ? base : b ? `${b} ${s}` : s;
}

/** Module nhận dạng giọng nói; `null` khi bản app không có. */
export const recognition = () => speech?.ExpoSpeechRecognitionModule ?? null;

export function recognitionAvailable(): boolean {
  try {
    return speech?.ExpoSpeechRecognitionModule.isRecognitionAvailable() ?? false;
  } catch {
    return false;
  }
}

export const MIC_DENIED = tr('Cần quyền micro và nhận dạng giọng nói để trả lời bằng giọng nói.');

/** Xin quyền micro. Bị chặn hẳn thì hệ điều hành không hỏi lại, nên mời mở Cài đặt. */
export async function requestMic(): Promise<boolean> {
  const perm = await recognition()?.requestPermissionsAsync();
  if (perm?.granted) return true;
  // Dùng hộp thoại vì nút trong trang có thể nằm dưới thanh chấm thẻ.
  if (perm && !perm.canAskAgain) {
    Alert.alert(tr('Chưa được phép dùng micro'), undefined, [
      { text: tr('Huỷ'), style: 'cancel' },
      { text: tr('Mở Cài đặt'), onPress: () => void Linking.openSettings() },
    ]);
  }
  return false;
}

/**
 * Đọc chính tả bằng engine nhận dạng của hệ điều hành (miễn phí, không qua server LEARN).
 * `onText` nhận toàn bộ câu trả lời mới (phần đã gõ + phần đang nói), cập nhật liên tục.
 */
export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string>();
  const base = useRef('');
  // Sự kiện nhận dạng là toàn cục: chỉ ô đang nghe mới nhận chữ.
  const mine = useRef(false);
  const [available] = useState(recognitionAvailable);

  useSpeechRecognitionEvent('result', (e) => {
    if (!mine.current) return;
    onText(joinDictation(base.current, e.results[0]?.transcript ?? ''));
  });
  useSpeechRecognitionEvent('end', () => {
    mine.current = false;
    setListening(false);
  });
  useSpeechRecognitionEvent('error', (e) => {
    if (!mine.current) return;
    mine.current = false;
    setListening(false);
    // Người dùng tự dừng hoặc im lặng: không phải lỗi cần báo.
    if (e.error !== 'aborted' && e.error !== 'no-speech')
      setError(tr('Không nhận được giọng nói, vui lòng thử lại.'));
  });

  const start = useCallback(async (current: string, lang: string) => {
    if (!speech) return;
    const { ExpoSpeechRecognitionModule } = speech;
    setError(undefined);
    if (!(await requestMic())) return setError(MIC_DENIED);
    base.current = current;
    mine.current = true;
    setListening(true);
    // Mỗi lần bấm nghe một câu (tự dừng khi ngừng nói); nói tiếp thì bấm lại, chữ được ghép thêm.
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true });
  }, []);
  const stop = useCallback(() => speech?.ExpoSpeechRecognitionModule.stop(), []);

  return { available, listening, error, start, stop };
}
