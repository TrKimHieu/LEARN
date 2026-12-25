export type Direction = 'ltr' | 'rtl';

/** Tên viết bằng chính ngôn ngữ đó, để người không đọc được tiếng Việt vẫn tìm ra. */
export const LANGUAGES = [
  { code: 'vi', name: 'Tiếng Việt', dir: 'ltr', locale: 'vi-VN' },
  { code: 'en', name: 'English', dir: 'ltr', locale: 'en-US' },
  { code: 'fr', name: 'Français', dir: 'ltr', locale: 'fr-FR' },
  { code: 'ja', name: '日本語', dir: 'ltr', locale: 'ja-JP' },
  { code: 'ar', name: 'العربية', dir: 'rtl', locale: 'ar-SA' },
  { code: 'he', name: 'עברית', dir: 'rtl', locale: 'he-IL' },
  { code: 'fa', name: 'فارسی', dir: 'rtl', locale: 'fa-IR' },
] as const satisfies readonly { code: string; name: string; dir: Direction; locale: string }[];

export type Language = (typeof LANGUAGES)[number]['code'];
