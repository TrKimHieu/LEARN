import { z } from 'zod';
import { smallImageSchema } from './course';

export const registerSchema = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(72),
  displayName: z.string().min(2).max(100),
  locale: z.enum(['vi', 'en']).default('vi'),
});

export const loginSchema = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(72),
});

export const patchMeSchema = z
  .object({
    displayName: z.string().min(2).max(100).optional(),
    locale: z.enum(['vi', 'en']).optional(),
    reviewReminder: z.boolean().optional(),
    /** Ảnh đại diện; null = bỏ ảnh. */
    avatarImage: smallImageSchema.nullable().optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
  })
  .strict();

/** FR-AUTH-07 — bước 1: xin thư đặt lại mật khẩu. Luôn trả 200, không lộ email có tồn tại. */
export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
  })
  .strict();

/** FR-AUTH-07 — bước 2: đặt mật khẩu mới bằng token trong thư. */
export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(200),
    newPassword: z.string().min(8).max(72),
  })
  .strict();

/** Mã 6 số gửi qua email — xác minh email và đặt lại mật khẩu trên mobile. */
const otpCode = z.string().regex(/^\d{6}$/, 'Mã gồm 6 chữ số.');

/** Xác minh email sau đăng ký: công khai, đúng mã mới cấp phiên đăng nhập. */
export const verifyEmailSchema = z
  .object({
    email: z
      .string()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    code: otpCode,
  })
  .strict();

/** Xin lại mã xác minh. Luôn trả 200, không lộ email có tồn tại. */
export const sendVerifyEmailSchema = forgotPasswordSchema;

/** Đặt lại mật khẩu bằng mã trong thư (thay cho đường dẫn — dùng trên app mobile). */
export const resetPasswordWithCodeSchema = z
  .object({
    email: z
      .string()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    code: otpCode,
    newPassword: z.string().min(8).max(72),
  })
  .strict();

/** Xoá tài khoản: nhập lại mật khẩu để xác nhận. */
export const deleteAccountSchema = z.object({ password: z.string().min(1).max(72) }).strict();

export const userPublicSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  role: z.enum(['LEARNER', 'ADMIN']),
  locale: z.enum(['vi', 'en']),
  emailVerifiedAt: z.string().nullable(),
  createdAt: z.string(),
  /** Nhận push nhắc ôn (Cài đặt). Tuỳ chọn để client cũ/fixture không có trường vẫn hợp lệ. */
  reviewReminder: z.boolean().optional(),
  avatarImage: z.string().nullable().optional(),
});

/** Đăng ký không cấp phiên: phải nhập mã OTP gửi qua email rồi mới đăng nhập được. */
export const registerResponseSchema = z.object({
  user: userPublicSchema,
  verificationRequired: z.literal(true),
});

export const authResponseSchema = z.object({
  user: userPublicSchema,
  accessToken: z.string(),
});

export const meResponseSchema = z.object({
  user: userPublicSchema,
  usage: z.record(z.string(), z.unknown()),
});

/**
 * Client native (app mobile — ADR 016). Không có cookie httpOnly, nên refresh token đi qua body
 * và client tự cất vào kho khoá của hệ điều hành (Keychain/Keystore). Chỉ bật khi request mang
 * header này; ở chế độ native server **không bao giờ đọc cookie**, nên một script trên trang web
 * đặt header này cũng không đổi được cookie của trình duyệt thành refresh token đọc được.
 */
export const CLIENT_HEADER = 'x-learn-client';
export const NATIVE_CLIENT = 'native';

/** Body của `/auth/refresh` và `/auth/logout` ở chế độ native. */
export const nativeRefreshSchema = z
  .object({
    refreshToken: z.string().min(20).max(200),
  })
  .strict();

export const nativeAuthResponseSchema = authResponseSchema.extend({
  refreshToken: z.string(),
});

export type NativeRefreshInput = z.infer<typeof nativeRefreshSchema>;
export type NativeAuthResponse = z.infer<typeof nativeAuthResponseSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PatchMeInput = z.infer<typeof patchMeSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type SendVerifyEmailInput = z.infer<typeof sendVerifyEmailSchema>;
export type RegisterResponse = z.infer<typeof registerResponseSchema>;
export type ResetPasswordWithCodeInput = z.infer<typeof resetPasswordWithCodeSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
export type UserPublic = z.infer<typeof userPublicSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
