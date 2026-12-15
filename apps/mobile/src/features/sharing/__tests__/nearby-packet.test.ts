import {
  NEARBY_SERVICE_UUID,
  shareTokenFromServices,
  shareTokenFromUrl,
  tokenToUuid,
} from '../nearby-packet';

// Đúng dạng máy chủ phát: randomBytes(16).toString('base64url') → 22 ký tự.
const token = 'AAECAwQFBgcICQoLDA0ODw';

test('token 16 byte thành UUID 128-bit và đọc ngược lại', () => {
  const uuid = tokenToUuid(token);
  expect(uuid).toBe('00010203-0405-0607-0809-0a0b0c0d0e0f');
  expect(shareTokenFromServices([NEARBY_SERVICE_UUID, uuid])).toBe(token);
});

test('iOS trả UUID chữ hoa, vẫn đọc được', () => {
  const services = [NEARBY_SERVICE_UUID, tokenToUuid('_-_-_-_-_-_-_-_-_-_-_w')].map((s) =>
    s.toUpperCase(),
  );
  expect(shareTokenFromServices(services)).toBe('_-_-_-_-_-_-_-_-_-_-_w');
});

test('bỏ qua thiết bị không phải LEARN hoặc thiếu token', () => {
  expect(shareTokenFromServices(undefined)).toBeNull();
  expect(shareTokenFromServices([tokenToUuid(token)])).toBeNull();
  expect(shareTokenFromServices([NEARBY_SERVICE_UUID])).toBeNull();
  expect(shareTokenFromServices([NEARBY_SERVICE_UUID, '180d'])).toBeNull();
});

test('token không phải 16 byte thì không phát được', () => {
  expect(() => tokenToUuid('abc')).toThrow();
  expect(() => tokenToUuid(`${token}AAAA`)).toThrow();
});

test('lấy token từ link chia sẻ', () => {
  expect(shareTokenFromUrl(`https://learnwebsite.id.vn/share/${token}`)).toBe(token);
  expect(shareTokenFromUrl('https://learnwebsite.id.vn/courses/x')).toBeNull();
});
