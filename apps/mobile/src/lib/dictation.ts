import { useCallback, useRef, useState } from 'react';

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

function recognitionAvailable(): boolean {
  try {
    return speech?.ExpoSpeechRecognitionModule.isRecognitionAvailable() ?? false;
  } catch {
    return false;
  }
}

/**
 * Đọc chính tả bằng engine nhận dạng của hệ điều hành (miễn phí, không qua server LEARN).
 * `onText` nhận toàn bộ câu trả lời mới (phần đã gõ + phần đang nói), cập nhật liên tục.
 */
export function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string>();
  const [needsSettings, setNeedsSettings] = useState(false);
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
    if (e.error !== 'aborted' && e.error !== 'no-speech') setError('Không nhận được giọng nói, vui lòng thử lại.');
  });

  const start = useCallback(async (current: string, lang: string) => {
    if (!speech) return;
    const { ExpoSpeechRecognitionModule } = speech;
    setError(undefined);
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    setNeedsSettings(!perm.granted && !perm.canAskAgain);
    if (!perm.granted) {
      setError('Cần quyền micro và nhận dạng giọng nói để trả lời bằng giọng nói.');
      return;
    }
    base.current = current;
    mine.current = true;
    setListening(true);
    // Mỗi lần bấm nghe một câu (tự dừng khi ngừng nói); nói tiếp thì bấm lại, chữ được ghép thêm.
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true });
  }, []);
  const stop = useCallback(() => speech?.ExpoSpeechRecognitionModule.stop(), []);

  return { available, listening, error, needsSettings, start, stop };
}
