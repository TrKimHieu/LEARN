import * as Speech from 'expo-speech';
import { recognition } from './dictation';
import { langOf, toSpeakable } from './speech';

/** Im lặng lâu hơn mức này thì coi như không trả lời. */
const LISTEN_MS = 12_000;

/** Đọc to rồi mới xong. Máy không có giọng đọc hoặc không báo kết thúc thì hết giờ chờ cũng đi tiếp. */
export function say(text: string, lang?: string): Promise<void> {
  const t = toSpeakable(text);
  if (!t) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(done, 4000 + t.length * 150);
    function done() {
      clearTimeout(timer);
      resolve();
    }
    void Speech.stop();
    Speech.speak(t, { language: lang ?? langOf(t), onDone: done, onStopped: done, onError: done });
  });
}

/** Nghe một câu. Im lặng thì trả chuỗi rỗng; máy không nghe được (mất mạng, thiếu ngôn ngữ) thì ném lỗi. */
export function listenOnce(lang: string): Promise<string> {
  const mod = recognition();
  if (!mod) return Promise.reject(new Error('unavailable'));
  return new Promise((resolve, reject) => {
    let heard = '';
    let failed: string | null = null;
    const subs = [
      mod.addListener('result', (e) => {
        heard = e.results[0]?.transcript ?? heard;
      }),
      mod.addListener('error', (e) => {
        if (e.error !== 'no-speech' && e.error !== 'aborted' && e.error !== 'speech-timeout')
          failed = e.error;
      }),
      mod.addListener('end', finish),
    ];
    const timer = setTimeout(() => mod.stop(), LISTEN_MS);
    // Phòng khi engine không báo 'end' sau `stop`.
    const last = setTimeout(finish, LISTEN_MS + 3000);
    function finish() {
      clearTimeout(timer);
      clearTimeout(last);
      subs.forEach((s) => s.remove());
      if (failed) reject(new Error(failed));
      else resolve(heard.trim());
    }
    mod.start({ lang, interimResults: true });
  });
}

/** Dừng ngay cả đọc lẫn nghe; `say` và `listenOnce` đang chờ sẽ tự kết thúc. */
export function silence() {
  void Speech.stop();
  recognition()?.abort();
}
