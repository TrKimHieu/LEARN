import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';

/** Bỏ cú pháp Markdown, khối code và trích dẫn `[n]` — đọc to chỉ phần chữ. */
export function toSpeakable(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[(\d{1,3})\](?!\()/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ngôn ngữ đọc/nghe: có dấu tiếng Việt thì vi-VN, không thì en-US (khoá học chỉ có vi/en). */
export function langOf(text: string): 'vi-VN' | 'en-US' {
  return /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i.test(text)
    ? 'vi-VN'
    : 'en-US';
}

/** Nút loa: bấm đọc, bấm lần nữa dừng; rời màn thì dừng. */
export function useSpeak() {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => void Speech.stop(), []);
  const stop = useCallback(() => {
    void Speech.stop();
    setSpeaking(false);
  }, []);
  const toggle = useCallback(
    (text: string) => {
      if (speaking) return stop();
      const t = toSpeakable(text);
      if (!t) return;
      void Speech.stop();
      setSpeaking(true);
      Speech.speak(t, {
        language: langOf(t),
        onDone: () => setSpeaking(false),
        onStopped: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    },
    [speaking, stop],
  );
  return { speaking, toggle, stop };
}
