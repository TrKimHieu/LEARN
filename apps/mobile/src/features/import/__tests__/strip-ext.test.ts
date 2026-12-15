import { stripExt } from '../strip-ext';

it('bỏ đuôi tệp cuối cùng', () => {
  expect(stripExt('sinh-hoc.pdf')).toBe('sinh-hoc');
  expect(stripExt('a.b.pdf')).toBe('a.b');
  expect(stripExt('notes')).toBe('notes');
  expect(stripExt('.pdf')).toBe('');
  expect(stripExt('  bai giang.docx ')).toBe('bai giang');
});
