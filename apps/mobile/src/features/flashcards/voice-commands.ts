import type { Grade } from './review-session';

export type VoiceCommand = Grade | 'STOP' | 'REPEAT';

const has = (text: string, phrases: readonly string[]) =>
  phrases.some((x) => ` ${text} `.includes(` ${x} `));

/**
 * Hiểu lời đáp cho câu hỏi "Thuộc hay chưa thuộc?". Giữ nguyên dấu thanh: bỏ dấu thì "đúng" thành "dừng".
 * Từ phủ định xét trước, vì "chưa thuộc" có chứa "thuộc". Không chắc thì trả `null` để hỏi lại,
 * không đoán mức nhớ thay người học.
 */
export function parseCommand(spoken: string): VoiceCommand | null {
  const t = spoken
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  if (has(t, ['dừng', 'thoát', 'stop'])) return 'STOP';
  if (has(t, ['đọc lại', 'nhắc lại', 'nghe lại'])) return 'REPEAT';
  if (has(t, ['chưa', 'không', 'quên', 'sai'])) return 'AGAIN';
  if (has(t, ['thuộc', 'nhớ', 'đúng'])) return 'GOOD';
  return null;
}
