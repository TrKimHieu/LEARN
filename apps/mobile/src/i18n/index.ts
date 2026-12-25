import { LANGUAGES, type Language } from './languages';
import { readLanguage } from './storage';

/**
 * Đa ngôn ngữ. Khoá dịch là chính câu tiếng Việt trong mã; `messages/<ngôn ngữ>.json` chứa bản dịch.
 * Ngôn ngữ đọc một lần lúc app khởi động (đổi thì app khởi động lại), nên hằng số cấp module dùng `tr`
 * được và không màn nào phải tự vẽ lại.
 */
const MESSAGES: Record<Exclude<Language, 'vi'>, () => Record<string, string>> = {
  en: () => require('./messages/en.json'),
  fr: () => require('./messages/fr.json'),
  ja: () => require('./messages/ja.json'),
  ar: () => require('./messages/ar.json'),
  he: () => require('./messages/he.json'),
  fa: () => require('./messages/fa.json'),
};

export const language: Language = readLanguage();
const current = LANGUAGES.find((l) => l.code === language)!;
export const locale: string = current.locale;
export const languageName: string = current.name;
const messages = language === 'vi' ? {} : MESSAGES[language]();

/** Câu app đã tự viết ra; câu lỗi không nằm trong đây là lỗi thô của thư viện. */
const said = new Set<string>();

/** `{0}` là tham số thứ nhất; `{0|card|cards}` chọn dạng số ít khi tham số là 1. */
export function format(message: string, args: readonly unknown[]): string {
  return message.replace(
    /\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g,
    (whole, i: string, one?: string, many?: string) => {
      if (Number(i) >= args.length) return whole;
      const value = args[Number(i)];
      if (one === undefined) return String(value ?? '');
      return String(value) === '1' ? one : many!;
    },
  );
}

export function tr(message: string, ...args: unknown[]): string {
  const out = format(messages[message] ?? message, args);
  if (language !== 'vi') said.add(out);
  return out;
}

/** Câu này do app viết cho người dùng đọc, không phải lỗi thô của thư viện. */
export function isOwnText(text: string): boolean {
  return language === 'vi' ? /[À-ỹ]/.test(text) : said.has(text);
}

export const translated = (message: string): boolean => messages[message] !== undefined;
