import { tr } from '@/i18n';
export type ExtractedPage = { page: number | null; text: string };

export type Extracted = {
  method: 'TEXT' | 'PDF_TEXT' | 'OCR';
  pages: ExtractedPage[];
  pageCount: number | null;
};

export type ImportErrorCode =
  | 'TOO_LARGE'
  | 'TOO_MANY_PAGES'
  | 'TIMEOUT'
  | 'EMPTY'
  | 'UNSUPPORTED'
  | 'UNREADABLE'
  | 'OCR_UNAVAILABLE';

const DEFAULT_MESSAGES: Record<ImportErrorCode, string> = {
  TOO_LARGE: tr('Tệp quá lớn. Chọn tệp nhỏ hơn 25 MB.'),
  TOO_MANY_PAGES: tr('Tài liệu quá 100 trang. Hãy tách nhỏ rồi nhập lại.'),
  TIMEOUT: tr('Đọc tệp quá 30 giây. Thử tệp ngắn hơn.'),
  EMPTY: tr('Không tìm thấy chữ trong tệp.'),
  UNSUPPORTED: tr(
    'Chưa hỗ trợ loại tệp này. Chọn PDF, Word (.docx), PowerPoint (.pptx), ảnh hoặc tệp văn bản.',
  ),
  UNREADABLE: tr('Không đọc được tệp. Kiểm tra lại tệp rồi thử lại.'),
  OCR_UNAVAILABLE: tr(
    'Nhận dạng chữ trong ảnh cần bản cài đặt đầy đủ của app, không chạy trong Expo Go.',
  ),
};

export class ImportError extends Error {
  code: ImportErrorCode;

  constructor(code: ImportErrorCode, message?: string) {
    super(message ?? DEFAULT_MESSAGES[code]);
    this.name = 'ImportError';
    this.code = code;
    Object.setPrototypeOf(this, ImportError.prototype);
  }
}
