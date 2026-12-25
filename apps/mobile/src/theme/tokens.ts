/**
 * Native roles sampled from the current website — ADR 002 supersedes old monochrome ADR 001.
 * Body/secondary/button contrast is checked in tokens.test.ts. No sibling source import.
 */
import type { TextStyle } from 'react-native';
import { language } from '@/i18n';

export type Palette = {
  scheme: 'light' | 'dark';
  app: string;
  /** Giấy kem của logo (web: --paper) — màu thương hiệu cố định ở cả hai tông. */
  paper: string;
  panel: string;
  panel2: string;
  muted: string;
  line: string;
  lineStrong: string;
  lineInput: string;
  track: string;
  fg: string;
  fgMuted: string;
  fgSubtle: string;
  primary: string;
  primaryPressed: string;
  /** Gờ đáy của nút nổi (web: --primary-edge). */
  primaryEdge: string;
  primaryFg: string;
  /** Liên kết, điểm nhấn trầm (web --accent*). */
  accent: string;
  accentSoft: string;
  accentLine: string;
  /** Nền xanh nhạt cho khối nổi bật (web --brand-soft). */
  brandSoft: string;
  amber: string;
  amberSoft: string;
  /** Thân mascot và logo (web --block-ink). */
  blockInk: string;
  /** Trạng thái — luôn đi kèm icon/chữ, màu chỉ là tín hiệu thứ hai (ADR 015). */
  ok: string;
  okSoft: string;
  okLine: string;
  /** Gờ đáy của nút xanh/đỏ trong bảng kết quả. */
  okEdge: string;
  bad: string;
  badSoft: string;
  badLine: string;
  badEdge: string;
  warn: string;
  warnSoft: string;
  warnLine: string;
  /** Chuỗi ngày học hôm nay đã giữ: ngọn lửa sáng, và số cùng tông đủ tương phản để đọc. */
  flameIcon: string;
  /** Đồng xu credit. */
  coinIcon: string;
  flame: string;
  /** Four course-cover surfaces using website semantic colors. */
  cover: readonly [string, string, string, string];
  coverAccent: readonly [string, string, string, string];
  coverInk: string;
  overlay: string;
};

export const light: Palette = {
  scheme: 'light',
  app: '#faf8f5',
  paper: '#faf8f5',
  panel: '#ffffff',
  panel2: '#fbfaf7',
  muted: '#f3efe8',
  line: '#ece8e1',
  lineStrong: '#cdc6b8',
  lineInput: '#8a8678',
  track: '#efebe4',
  fg: '#1e202a',
  fgMuted: '#3c3f4c',
  fgSubtle: '#5a5d6b',
  primary: '#2f66e8',
  primaryPressed: '#2858cc',
  primaryEdge: '#1f47a8',
  primaryFg: '#ffffff',
  accent: '#2d3142',
  accentSoft: '#eceef4',
  accentLine: '#c5c9d6',
  brandSoft: '#e7eefd',
  amber: '#ffd166',
  amberSoft: '#fff4d6',
  blockInk: '#1e2233',
  ok: '#16704f',
  okSoft: '#e6f4ec',
  okLine: '#5cb88a',
  okEdge: '#0e4b35',
  bad: '#c72d53',
  badSoft: '#fde8ed',
  badLine: '#ef476f',
  badEdge: '#8f1f3b',
  warn: '#8a6100',
  warnSoft: '#fff4d6',
  warnLine: '#ddae3c',
  flameIcon: '#ff8a00',
  coinIcon: '#ddae3c',
  flame: '#c2410c',
  cover: ['#e7eefd', '#fff4d6', '#e6f4ec', '#fde8ed'],
  coverAccent: ['#c5c9d6', '#ddae3c', '#5cb88a', '#ef476f'],
  coverInk: 'rgba(43,43,43,0.22)',
  overlay: 'rgba(28,28,28,0.35)',
};

export const dark: Palette = {
  scheme: 'dark',
  app: '#16171f',
  paper: '#faf8f5',
  panel: '#1f212c',
  panel2: '#262936',
  muted: '#2a2d3a',
  line: '#333644',
  lineStrong: '#565b6e',
  lineInput: '#858a9c',
  track: '#333644',
  fg: '#f1f1ee',
  fgMuted: '#cfd1da',
  fgSubtle: '#a7abba',
  primary: '#2f66e8',
  primaryPressed: '#2858cc',
  primaryEdge: '#4a78ec',
  primaryFg: '#ffffff',
  accent: '#8fb2fa',
  accentSoft: '#1c2a4d',
  accentLine: '#3a5aa8',
  brandSoft: '#1c2a4d',
  amber: '#ffd166',
  amberSoft: '#3a3220',
  blockInk: '#1e2233',
  ok: '#7fd6a4',
  okSoft: '#16332a',
  okLine: '#2f7a55',
  okEdge: '#4fa877',
  bad: '#f58aa5',
  badSoft: '#3a1d2a',
  badLine: '#ef476f',
  badEdge: '#cf5f7d',
  warn: '#ffd166',
  warnSoft: '#3a3220',
  warnLine: '#8a7430',
  flameIcon: '#ff8a00',
  coinIcon: '#ffd166',
  flame: '#ff9a3c',
  cover: ['#1c2a4d', '#3a3220', '#16332a', '#3a1d2a'],
  coverAccent: ['#3a5aa8', '#8a7430', '#2f7a55', '#ef476f'],
  coverInk: 'rgba(227,227,227,0.2)',
  overlay: 'rgba(0,0,0,0.5)',
};

type Face = Pick<TextStyle, 'fontFamily' | 'fontWeight'>;

/** Inter và Plus Jakarta Sans không có chữ Ả Rập, Do Thái, Ba Tư, Nhật: dùng font hệ thống để còn nét đậm. */
const systemFont = ['ar', 'he', 'fa', 'ja'].includes(language);
const face = (fontFamily: string, fontWeight: Face['fontWeight']): Face =>
  systemFont ? { fontWeight } : { fontFamily };

/** Inter cho giao diện và bài đọc, Plus Jakarta Sans cho tiêu đề — cùng website (ADR 002). Nạp trong `fonts.ts`. */
export const font = {
  regular: face('Inter_400Regular', '400'),
  medium: face('Inter_500Medium', '500'),
  semibold: face('Inter_600SemiBold', '600'),
  bold: face('Inter_700Bold', '700'),
  displaySemibold: face('PlusJakartaSans_600SemiBold', '600'),
  displayBold: face('PlusJakartaSans_700Bold', '700'),
};

/** Giãn chữ làm đứt nét nối của chữ Ả Rập. */
export const tracking = (value: number) => (systemFont ? 0 : value);

/** Bóng thẻ như web `--sh-card` (tông tối gần như tắt, viền gánh việc tách lớp). */
export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
    elevation: 1,
  },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { control: 14, card: 20, panel: 24, pill: 9999 } as const;

/** Chữ nhỏ nhất 14px cho nội dung đọc — NFR-UX-07 của LEARN; 12–13px chỉ cho nhãn phụ. */
/** Dòng của title/display cao hơn thường lệ: Android phóng chữ to không tuyến tính, dòng thấp thì mất dấu nặng. */
export const text = {
  display: { ...font.displayBold, fontSize: 30, lineHeight: 42, letterSpacing: tracking(-0.5) },
  title: { ...font.displayBold, fontSize: 24, lineHeight: 34, letterSpacing: tracking(-0.3) },
  heading: { ...font.displaySemibold, fontSize: 18, lineHeight: 27 },
  body: { ...font.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { ...font.semibold, fontSize: 16, lineHeight: 24 },
  small: { ...font.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { ...font.semibold, fontSize: 14, lineHeight: 20 },
  caption: { ...font.medium, fontSize: 12, lineHeight: 16 },
} as const;

export type TextVariant = keyof typeof text;
