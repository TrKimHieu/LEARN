import { language } from '@/i18n';
import type { Language } from '@/i18n/languages';
import type { Grade } from './review-session';

export type VoiceCommand = Grade | 'STOP' | 'REPEAT';

/** Xét theo thứ tự này: phủ định trước, vì "chưa thuộc" có chứa "thuộc". */
const ORDER = ['STOP', 'REPEAT', 'AGAIN', 'GOOD'] as const;

const PHRASES: Record<Language, Record<(typeof ORDER)[number], readonly string[]>> = {
  vi: {
    STOP: ['dừng', 'thoát', 'stop'],
    REPEAT: ['đọc lại', 'nhắc lại', 'nghe lại'],
    AGAIN: ['chưa', 'không', 'quên', 'sai'],
    GOOD: ['thuộc', 'nhớ', 'đúng'],
  },
  en: {
    STOP: ['stop', 'exit', 'quit'],
    REPEAT: ['repeat', 'say again', 'read again'],
    AGAIN: ['no', 'not', 'don t', 'didn t', 'forgot', 'wrong'],
    GOOD: ['yes', 'know', 'knew', 'remember', 'right', 'correct'],
  },
  fr: {
    STOP: ['stop', 'arrête', 'arrêter', 'quitter'],
    REPEAT: ['répète', 'répéter', 'relire', 'encore une fois'],
    AGAIN: ['non', 'pas', 'oublié', 'faux'],
    GOOD: ['oui', 'sais', 'savais', 'acquis', 'juste', 'correct'],
  },
  ja: {
    STOP: ['停止', '終了', 'やめ', 'ストップ'],
    REPEAT: ['もう一度', 'もう一回', '繰り返'],
    AGAIN: ['いいえ', 'まだ', 'ない', 'なかった', '忘れ', '違'],
    GOOD: ['はい', '覚え', 'わかった', '分かった', '正解'],
  },
  ar: {
    STOP: ['توقف', 'قف', 'خروج'],
    REPEAT: ['أعد', 'اعد', 'كرر', 'مرة أخرى', 'مرة اخرى'],
    AGAIN: ['لا', 'لم', 'ليس', 'نسيت', 'خطأ'],
    GOOD: ['نعم', 'أعرف', 'اعرف', 'حفظت', 'حفظتها', 'أتذكر', 'اتذكر', 'صحيح'],
  },
  he: {
    STOP: ['עצור', 'תעצור', 'עצרי', 'צא'],
    REPEAT: ['שוב', 'חזור', 'תחזור', 'עוד פעם'],
    AGAIN: ['לא', 'שכחתי', 'טעות'],
    GOOD: ['כן', 'יודע', 'יודעת', 'ידעתי', 'זוכר', 'זוכרת', 'נכון'],
  },
  fa: {
    STOP: ['توقف', 'بس', 'خروج'],
    REPEAT: ['دوباره', 'تکرار'],
    AGAIN: [
      'نه',
      'نمی',
      'نمیدانم',
      'نمیدونم',
      'بلد نیستم',
      'نیستم',
      'نبودم',
      'یادم نیست',
      'یادم رفت',
      'غلط',
    ],
    GOOD: ['بله', 'آره', 'بلدم', 'بلد بودم', 'میدانم', 'میدونم', 'یادم هست', 'درست'],
  },
};

/** Tiếng Nhật không có dấu cách giữa các từ nên chỉ cần chứa cụm; tiếng khác phải khớp trọn từ. */
const has = (lang: Language, text: string, phrases: readonly string[]) =>
  phrases.some((x) => (lang === 'ja' ? text.includes(x) : ` ${text} `.includes(` ${x} `)));

/**
 * Hiểu lời đáp cho câu hỏi "Thuộc hay chưa thuộc?". Giữ nguyên dấu thanh: bỏ dấu thì "đúng" thành "dừng".
 * Không chắc thì trả `null` để hỏi lại, không đoán mức nhớ thay người học.
 */
export function parseCommand(spoken: string, lang: Language = language): VoiceCommand | null {
  const text = spoken
    .normalize('NFC')
    .toLowerCase()
    // Tiếng Ba Tư viết "نمی‌دانم" với ký tự nối không rộng: bỏ đi để thành một từ.
    .replace(/\u200c/g, '')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
  return ORDER.find((c) => has(lang, text, PHRASES[lang][c])) ?? null;
}
