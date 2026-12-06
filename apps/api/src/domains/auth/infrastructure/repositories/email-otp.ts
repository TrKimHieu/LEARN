import { createHash, randomInt, timingSafeEqual } from 'crypto';

/**
 * Mã OTP 6 số gửi qua email. Redis chỉ giữ SHA-256 của mã (cùng mô hình token đặt lại mật khẩu):
 * lộ Redis không lộ mã. Hàm thuần, test được không cần Redis.
 */
export function createOtp(): { code: string; codeHash: string } {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return { code, codeHash: hashOtp(code) };
}

export function hashOtp(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/** So mã người dùng nhập với hash đã lưu, thời gian so không phụ thuộc vị trí sai. */
export function otpMatches(code: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const a = Buffer.from(hashOtp(code), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
