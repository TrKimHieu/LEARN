import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { loginSchema, registerSchema } from '@learn/contracts';
import '@/lib/zod-messages';

/** Lỗi đầu tiên của từng trường, đúng như người dùng đọc thấy dưới ô nhập. */
function errorsOf(schema: z.ZodType, value: unknown): Record<string, string> {
  const result = schema.safeParse(value);
  if (result.success) return {};
  const out: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

const validRegister = { email: 'ban@vidu.com', password: 'matkhau123', displayName: 'Minh' };

describe('registerSchema — tên hiển thị (biên 0/1/2/100/101)', () => {
  it('từ chối tên rỗng (0 ký tự)', () => {
    expect(errorsOf(registerSchema, { ...validRegister, displayName: '' }).displayName).toBe(
      'Cần ít nhất 2 ký tự.',
    );
  });

  it('từ chối tên 1 ký tự (dưới biên dưới)', () => {
    expect(errorsOf(registerSchema, { ...validRegister, displayName: 'A' }).displayName).toBe(
      'Cần ít nhất 2 ký tự.',
    );
  });

  it('chấp nhận tên đúng 2 ký tự (biên dưới)', () => {
    expect(registerSchema.safeParse({ ...validRegister, displayName: 'An' }).success).toBe(true);
  });

  it('chấp nhận tên đúng 100 ký tự (biên trên)', () => {
    expect(registerSchema.safeParse({ ...validRegister, displayName: 'a'.repeat(100) }).success).toBe(
      true,
    );
  });

  it('từ chối tên 101 ký tự (trên biên trên)', () => {
    expect(
      errorsOf(registerSchema, { ...validRegister, displayName: 'a'.repeat(101) }).displayName,
    ).toBe('Tối đa 100 ký tự.');
  });
});

describe('registerSchema — mật khẩu và email', () => {
  it('từ chối mật khẩu 7 ký tự, nhận mật khẩu 8 ký tự (biên 8)', () => {
    expect(errorsOf(registerSchema, { ...validRegister, password: '1234567' }).password).toBe(
      'Cần ít nhất 8 ký tự.',
    );
    expect(registerSchema.safeParse({ ...validRegister, password: '12345678' }).success).toBe(true);
  });

  it('từ chối mật khẩu 73 ký tự (trên biên 72)', () => {
    expect(errorsOf(registerSchema, { ...validRegister, password: 'a'.repeat(73) }).password).toBe(
      'Tối đa 72 ký tự.',
    );
  });

  it('từ chối email sai định dạng', () => {
    expect(errorsOf(registerSchema, { ...validRegister, email: 'sai' }).email).toBe(
      'Email không hợp lệ.',
    );
  });

  it('chuẩn hoá email về chữ thường', () => {
    const parsed = registerSchema.parse({ ...validRegister, email: 'Ban@ViDu.COM' });
    expect(parsed.email).toBe('ban@vidu.com');
  });
});

describe('loginSchema — biên mật khẩu 0/1', () => {
  it('từ chối mật khẩu rỗng', () => {
    expect(errorsOf(loginSchema, { email: 'ban@vidu.com', password: '' }).password).toBe(
      'Không được để trống.',
    );
  });

  it('chấp nhận mật khẩu 1 ký tự (đăng nhập không đặt độ dài tối thiểu)', () => {
    expect(loginSchema.safeParse({ email: 'ban@vidu.com', password: 'a' }).success).toBe(true);
  });
});
