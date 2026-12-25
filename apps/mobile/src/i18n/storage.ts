import { kv } from './kv';
import { LANGUAGES, type Direction, type Language } from './languages';

const LANGUAGE_KEY = 'i18n.language';
const directionKey = (code: Language) => `i18n.direction.${code}`;

/** Đọc đồng bộ: chữ phải đúng ngôn ngữ ngay từ khung hình đầu. Kho hỏng thì về mặc định. */
function read(key: string): string | null {
  try {
    return kv.get(key);
  } catch {
    return null;
  }
}

export function readLanguage(): Language {
  const saved = read(LANGUAGE_KEY);
  return LANGUAGES.find((l) => l.code === saved)?.code ?? 'vi';
}

/** Hướng người dùng chọn cho ngôn ngữ đó; chưa chọn thì theo hướng tự nhiên của ngôn ngữ. */
export function readDirection(code: Language): Direction {
  const saved = read(directionKey(code));
  if (saved === 'ltr' || saved === 'rtl') return saved;
  return LANGUAGES.find((l) => l.code === code)!.dir;
}

export function saveLanguage(code: Language): void {
  kv.set(LANGUAGE_KEY, code);
}

export function saveDirection(code: Language, direction: Direction): void {
  kv.set(directionKey(code), direction);
}
