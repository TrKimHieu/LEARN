import { buildPdfViewerHtml } from '../pdf-viewer-html';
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
