import { buildPdfViewerHtml, MATCH_ITEMS_SOURCE } from '../pdf-viewer-html';
import { searchableQuote, viewerMode } from '../source-viewer-logic';

it('chọn cách mở theo tệp trên máy và nền tảng', () => {
  expect(viewerMode({ mime: 'application/pdf', present: true }, 'android')).toBe('pdf');
  expect(viewerMode({ mime: 'image/png', present: true }, 'ios')).toBe('image');
  expect(viewerMode({ mime: 'text/markdown', present: true }, 'ios')).toBe('excerpt');
  expect(viewerMode({ mime: 'application/pdf', present: false }, 'ios')).toBe('excerpt');
  expect(viewerMode({ mime: 'application/pdf', present: true }, 'web')).toBe('excerpt');
  expect(viewerMode(null, 'android')).toBe('excerpt');
});

it('đoạn trích tìm được trong PDF: bỏ dấu heading, dấu cắt, gộp khoảng trắng', () => {
  expect(searchableQuote('## Mục 1\nQuang  hợp\ncần ánh sáng…')).toBe(
    'Mục 1 Quang hợp cần ánh sáng',
  );
});

it('nhúng đoạn trích an toàn trong <script>', () => {
  const html = buildPdfViewerHtml({
    libSource: '',
    workerSource: '',
    page: 3,
    pageTo: 4,
    quote: '</script><b>x',
    highlight: 'red',
    background: '#fff',
  });
  expect(html).not.toContain('</script><b>');
  expect(html).toContain('const TARGET = 3;');
  expect(html).toContain('const TARGET_TO = 4;');
});

describe('tìm đoạn trích trong chữ của trang PDF', () => {
  const match = new Function(`${MATCH_ITEMS_SOURCE}; return matchItems;`)() as (
    strs: string[],
    quote: string,
  ) => number[];

  it('đoạn trích vắt qua dòng trống', () => {
    const page = ['Chương 1', '', 'Quang hợp', '', ' ', '', 'cần ánh sáng', '', 'và nước.', 'Hết'];
    expect(match(page, 'Quang hợp cần ánh sáng và nước.')).toEqual([2, 6, 8]);
  });
  it('từ bị cắt đôi, dấu tiếng Việt tách rời', () => {
    expect(
      match(['Quang h', 'ợp cần ', 'ánh sáng'.normalize('NFD')], 'quang hợp cần ánh sáng'),
    ).toEqual([0, 1, 2]);
  });
  it('không có trong trang, hoặc quá ngắn để chắc chắn', () => {
    expect(match(['Quang hợp cần ánh sáng'], 'Hô hấp tế bào diễn ra')).toEqual([]);
    expect(match(['Quang hợp'], 'Qua')).toEqual([]);
    expect(match(['Quang hợp'], '')).toEqual([]);
  });
});
