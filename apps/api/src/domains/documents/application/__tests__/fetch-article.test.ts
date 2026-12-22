import { describe, expect, it } from 'vitest';
import { articleText, assertPublicUrl, isPublicIp } from '../fetch-article';

describe('chặn mạng nội bộ', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.31.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '255.255.255.255',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:10.0.0.1',
    '64:ff9b::a00:1',
    '2002:a00:1::',
  ])('%s không phải IP công cộng', (ip) => expect(isPublicIp(ip)).toBe(false));

  it.each(['8.8.8.8', '1.1.1.1', '2606:4700::1111'])('%s là IP công cộng', (ip) =>
    expect(isPublicIp(ip)).toBe(true),
  );

  it.each([
    'http://example.com',
    'https://example.com:8443',
    'https://user:pw@example.com',
    'https://127.0.0.1/x',
    'https://2130706433/',
    'https://0x7f.1/',
    'https://[::1]/',
    'file:///etc/passwd',
    'abc',
  ])('từ chối %s', (url) => expect(() => assertPublicUrl(url)).toThrow());

  it('nhận link https thường', () =>
    expect(assertPublicUrl('https://vi.wikipedia.org/wiki/A').hostname).toBe('vi.wikipedia.org'));
});

it('lấy nội dung chính, bỏ menu, giữ tiêu đề mục', () => {
  const para = 'Quang hợp là quá trình cây xanh dùng ánh sáng để tạo chất hữu cơ. '.repeat(6);
  const got = articleText(
    `<html><head><title>Quang hợp</title></head><body><nav>Menu Đăng nhập</nav><article><h2>Khái niệm</h2><p>${para}</p><ul><li><p>Ý một</p></li></ul><p>${para}</p></article><script>x()</script></body></html>`,
  );
  expect(got?.title).toBe('Quang hợp');
  expect(got?.text).toContain('## Khái niệm\n\nQuang hợp là');
  expect(got?.text.match(/Ý một/g)).toHaveLength(1);
  expect(got?.text).not.toContain('Đăng nhập');
  expect(got?.text).not.toContain('x()');
});

it('ô bảng không dính chữ vào nhau', () => {
  const para = 'Quang hợp là quá trình cây xanh dùng ánh sáng để tạo chất hữu cơ. '.repeat(6);
  const got = articleText(
    `<html><body><article><p>${para}</p><table><tr><th>Phát triển bởi</th><td>CERN</td></tr></table><p>${para}</p></article></body></html>`,
  );
  expect(got?.text).toContain('Phát triển bởi CERN');
});
