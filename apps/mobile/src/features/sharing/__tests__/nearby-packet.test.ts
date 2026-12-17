import {
  NEARBY_DATA_UUID16,
  NEARBY_SERVICE_UUID,
  advertiseOptions,
  shareTokenFromDevice,
  shareTokenFromUrl,
  tokenToUuid,
} from '../nearby-packet';

const shareTokenFromServices = (serviceUUIDs?: string[]) => shareTokenFromDevice({ serviceUUIDs });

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

test('Android: gói chính chỉ 1 UUID 128-bit, token đi trong service data 16-bit (vừa 31 byte)', () => {
  const o = advertiseOptions(token, 'android');
  expect(o.serviceUUIDs).toEqual([NEARBY_SERVICE_UUID]);
  // 2 (độ dài + kiểu) + 2 (UUID 16-bit) + 16 (token) = 20 byte trong scan response.
  expect(o.advertisingData?.serviceData16).toEqual([
    { uuid: NEARBY_DATA_UUID16, data: '000102030405060708090a0b0c0d0e0f' },
  ]);
});

test('iOS: chỉ phát được service UUID, hệ điều hành tự dời UUID thừa sang scan response', () => {
  expect(advertiseOptions(token, 'ios')).toEqual({
    serviceUUIDs: [NEARBY_SERVICE_UUID, tokenToUuid(token)],
  });
});

test('máy nhận đọc token từ service data (Android trả UUID 16-bit dạng đầy đủ)', () => {
  const data = advertiseOptions(token, 'android').advertisingData!.serviceData16![0]!.data;
  const full = `0000${NEARBY_DATA_UUID16}-0000-1000-8000-00805f9b34fb`;
  expect(
    shareTokenFromDevice({
      serviceUUIDs: [NEARBY_SERVICE_UUID],
      serviceData: [{ uuid: full, data }],
    }),
  ).toBe(token);
  expect(
    shareTokenFromDevice({
      serviceUUIDs: [NEARBY_SERVICE_UUID.toUpperCase()],
      serviceData: [{ uuid: NEARBY_DATA_UUID16.toUpperCase(), data: data.toUpperCase() }],
    }),
  ).toBe(token);
  expect(shareTokenFromDevice({ serviceData: [{ uuid: full, data }] })).toBeNull();
});
