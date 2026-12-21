import { contentPath, safePushPath } from '../deep-link';

/**
 * TEST ĐẦU VÀO XẤU CHO DEEP LINK VÀ PUSH (SEC-06, SEC-07)
 *
 * Link và dữ liệu push là dữ liệu từ bên ngoài; kẻ xấu có thể gửi link giả để mở màn lạ hoặc để mã
 * đi thẳng vào URL API. Nguyên tắc: link lạ → trả null (không mở), link tốt → đường dẫn trong app.
 */

describe('contentPath: link hợp lệ vẫn đi được', () => {
  it.each([
    ['learn://course/c1', '/course/c1'],
    ['https://learn.test/courses/c1/lessons/l1', '/course/c1/lesson/l1'],
    ['learn://deck/d1', '/deck/d1'],
    ['learn://decks/d1/review', '/deck-review?deck=d1'],
    ['https://learn.test/courses/c1?utm=x#top', '/course/c1'],
  ])('%s → %s', (input, out) => expect(contentPath(input)).toBe(out));
});

describe('contentPath: link xấu bị từ chối (trả null)', () => {
  it.each([
    ['đi lên thư mục cha', 'learn://course/..'],
    ['đi lên thư mục cha lồng sâu', 'learn://course/c1/../../admin'],
    ['mã hoá %2F', 'learn://course/c1%2F..%2Fadmin'],
    ['mã hoá dấu chấm %2e%2e', 'learn://course/%2e%2e'],
    ['ký tự dấu cách', 'learn://course/c 1'],
    ['chèn query vào mã', 'learn://course/c1&admin=1'],
    ['dấu chấm phẩy', 'learn://course/c1;x'],
    ['thiếu mã', 'learn://course'],
    ['mã rỗng', 'learn://course/'],
    ['gốc không biết', 'learn://admin/x'],
    ['gốc là javascript', 'javascript:alert(1)'],
    ['share: mã quá ngắn', 'learn://share/abc'],
    ['share: mã quá dài', `learn://share/${'a'.repeat(65)}`],
    ['share: thừa đoạn', `learn://share/${'a'.repeat(30)}/x`],
    ['share: ký tự lạ', `learn://share/${'a'.repeat(21)}!`],
  ])('%s', (_name, input) => expect(contentPath(input)).toBeNull());

  it('share với mã đúng dạng thì mở', () => {
    const t = 'a'.repeat(30);
    expect(contentPath(`learn://share/${t}`)).toBe(`/share/${t}`);
  });
});

describe('safePushPath: đường dẫn trong dữ liệu push', () => {
  it.each(['/course/c1', '/review', '/(tabs)/decks', '/share/abc?x=1'])('nhận %s', (u) =>
    expect(safePushPath(u)).toBe(u),
  );

  it.each([
    ['URL ngoài', 'https://evil.example/phish'],
    ['URL cùng giao thức //host', '//evil.example/x'],
    ['dùng \\ thay /', '/\\evil.example'],
    ['scheme tự đặt', 'learn://course/c1'],
    ['javascript', 'javascript:alert(1)'],
    ['có ký tự điều khiển', '/course/c1\r\nSet-Cookie: x'],
    ['rỗng', ''],
    ['không bắt đầu bằng /', 'course/c1'],
    ['không phải chuỗi (số)', 42],
    ['không phải chuỗi (object)', { url: '/x' }],
    ['null', null],
    ['undefined', undefined],
  ])('từ chối: %s', (_n, u) => expect(safePushPath(u)).toBeNull());
});
