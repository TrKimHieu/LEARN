import { nfcErrorText, nfcShareUri } from '../nfc-packet';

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
