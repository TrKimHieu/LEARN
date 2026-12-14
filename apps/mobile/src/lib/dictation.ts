import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useRef, useState } from 'react';

/** Ghép chữ đọc được vào sau phần đã gõ (không ghi đè chữ người dùng). */
export function joinDictation(base: string, spoken: string): string {
  const b = base.trimEnd();
  const s = spoken.trim();
  return !s ? base : b ? `${b} ${s}` : s;
}

function recognitionAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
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
    setError(undefined);
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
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
  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);

  return { available, listening, error, start, stop };
}
