import { nfcErrorText, nfcShareUri, nfcTagProblem, shareTokenFromUris } from '../nfc-packet';

const TOKEN = 'AbCdEfGhIjKlMnOpQrStUv';

describe('nfcShareUri', () => {
  it('nhận link chia sẻ https hợp lệ', () => {
    const url = `https://learnwebsite.id.vn/share/${TOKEN}`;
    expect(nfcShareUri(url)).toBe(url);
  });
  it('từ chối link không phải https hoặc không phải link chia sẻ', () => {
    expect(nfcShareUri(`http://x.vn/share/${TOKEN}`)).toBeNull();
    expect(nfcShareUri('https://x.vn/courses/abc')).toBeNull();
    expect(nfcShareUri('https://x.vn/share/short')).toBeNull();
  });
});

describe('nfcErrorText', () => {
  it.each([
    ['UserCancel', 'Đã huỷ ghi thẻ.'],
    ['not supported', 'Máy này không có NFC.'],
    ['disabled', 'NFC đang tắt. Hãy bật NFC trong Cài đặt rồi thử lại.'],
    ['tag is read only', 'Thẻ này không ghi được (chỉ đọc hoặc quá nhỏ).'],
  ])('%s', (msg, text) => expect(nfcErrorText(new Error(msg))).toBe(text));
  it('lỗi lạ hoặc không phải Error', () => {
    expect(nfcErrorText(undefined)).toMatch(/Ghi thẻ thất bại/);
  });
});

describe('nfcTagProblem', () => {
  it('NTAG215 (496 byte) ghi được link chia sẻ', () => {
    expect(nfcTagProblem({ isWritable: true, maxSize: 496 }, 60)).toBeNull();
  });
  it('thẻ khoá hoặc quá nhỏ ra lời nhắn đúng', () => {
    expect(nfcErrorText(new Error(nfcTagProblem({ isWritable: false }, 60)!))).toMatch(/không ghi được/);
    expect(nfcErrorText(new Error(nfcTagProblem({ maxSize: 46 }, 60)!))).toMatch(/không ghi được/);
  });
  it('không đọc được thông tin thẻ thì vẫn thử ghi', () => {
    expect(nfcTagProblem(null, 60)).toBeNull();
  });
});

describe('shareTokenFromUris', () => {
  it('lấy token từ link chia sẻ trên thẻ, bỏ qua link khác', () => {
    expect(shareTokenFromUris(['https://x.vn/courses/a', `https://x.vn/share/${TOKEN}`])).toBe(TOKEN);
  });
  it('thẻ trống hoặc link lạ thì null', () => {
    expect(shareTokenFromUris([])).toBeNull();
    expect(shareTokenFromUris([`http://evil.vn/share/${TOKEN}`])).toBeNull();
  });
});
