import { describe, it, expect } from 'vitest';
import { createOtp, hashOtp, otpMatches } from '../email-otp';

describe('email OTP', () => {
  it('sinh mã đúng 6 chữ số và hash khớp', () => {
    for (let i = 0; i < 50; i++) {
      const { code, codeHash } = createOtp();
      expect(code).toMatch(/^\d{6}$/);
      expect(codeHash).toBe(hashOtp(code));
    }
  });

  it('chỉ khớp đúng mã', () => {
    const { code, codeHash } = createOtp();
    expect(otpMatches(code, codeHash)).toBe(true);
    expect(otpMatches(code === '000000' ? '000001' : '000000', codeHash)).toBe(false);
    expect(otpMatches(code, null)).toBe(false);
  });
});
