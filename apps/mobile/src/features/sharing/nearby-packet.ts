/**
 * Gói tin "Chia sẻ gần" qua BLE. Gói quảng bá chỉ 31 byte. Máy phát quảng bá UUID cố định của LEARN
 * (để máy nhận lọc) cùng token link chia sẻ (16 byte ngẫu nhiên). Tên khoá học máy nhận tự hỏi API.
 * - Android: hai UUID 128-bit là 37 byte, quá gói chính → token đi trong service data ở scan response.
 * - iOS chỉ cho phát service UUID: token là UUID thứ hai, iOS tự dời UUID thừa sang scan response.
 */
import type { BLEDevice } from 'munim-bluetooth';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** UUID riêng của tính năng, chỉ để nhận ra máy đang chia sẻ khoá học LEARN. */
export const NEARBY_SERVICE_UUID = '7c1e0b52-3d6a-4f8e-9b21-5a4c8e2d1f60';

/** UUID 16-bit gắn service data chứa token (chỉ dùng kèm NEARBY_SERVICE_UUID nên trùng cũng không sao). */
export const NEARBY_DATA_UUID16 = 'f1e4';

/** Token base64url 22 ký tự (16 byte) → UUID `xxxxxxxx-xxxx-…`. Sai độ dài thì ném lỗi. */
export function tokenToUuid(token: string): string {
  if (!/^[A-Za-z0-9_-]{22}$/.test(token)) throw new Error('Token chia sẻ không phải 16 byte');
  let bits = '';
  for (const c of token) bits += ALPHABET.indexOf(c).toString(2).padStart(6, '0');
  const hex = bits
    .slice(0, 128)
    .match(/.{4}/g)!
    .map((b) => parseInt(b, 2).toString(16))
    .join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function uuidToToken(uuid: string): string | null {
  const hex = uuid.replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  let bits = '';
  for (const c of hex) bits += parseInt(c, 16).toString(2).padStart(4, '0');
  return (bits + '0000')
    .match(/.{6}/g)!
    .map((b) => ALPHABET[parseInt(b, 2)])
    .join('');
}

/** Tham số `startAdvertising` cho token này. */
export function advertiseOptions(token: string, os: string) {
  const uuid = tokenToUuid(token);
  return os === 'ios'
    ? { serviceUUIDs: [NEARBY_SERVICE_UUID, uuid] }
    : {
        serviceUUIDs: [NEARBY_SERVICE_UUID],
        advertisingData: {
          serviceData16: [{ uuid: NEARBY_DATA_UUID16, data: uuid.replace(/-/g, '') }],
        },
      };
}

const isDataUuid = (uuid: string) => {
  const u = uuid.toLowerCase();
  return u === NEARBY_DATA_UUID16 || u === `0000${NEARBY_DATA_UUID16}-0000-1000-8000-00805f9b34fb`;
};

/** Token từ một thiết bị dò được; null nếu không phải máy LEARN đang chia sẻ. */
export function shareTokenFromDevice(
  d: Pick<BLEDevice, 'serviceUUIDs' | 'serviceData'>,
): string | null {
  const services = (d.serviceUUIDs ?? []).map((s) => s.toLowerCase());
  if (!services.includes(NEARBY_SERVICE_UUID)) return null;
  const data = d.serviceData?.find((e) => isDataUuid(e.uuid))?.data;
  for (const hex of [data, ...services.filter((s) => s !== NEARBY_SERVICE_UUID)]) {
    const token = hex ? uuidToToken(hex) : null;
    if (token) return token;
  }
  return null;
}

/** Token trong link chia sẻ máy chủ trả về (`…/share/<token>`). */
export function shareTokenFromUrl(url: string): string | null {
  return /\/share\/([A-Za-z0-9_-]{22,64})$/.exec(url)?.[1] ?? null;
}
