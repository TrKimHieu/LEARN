import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Body,
  HttpCode,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { HttpStatus } from '@nestjs/common';
import { zodBody, ApiError } from '../../../core/exceptions/errors';
import {
  Auth,
  CurrentUser,
  RateLimitGuard,
  Throttle,
  type UserContext,
} from '../../../core/security';
import {
  registerSchema,
  loginSchema,
  patchMeSchema,
  updateUserPrefsSchema,
  type UpdateUserPrefsInput,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  nativeRefreshSchema,
  verifyEmailSchema,
  sendVerifyEmailSchema,
  type SendVerifyEmailInput,
  resetPasswordWithCodeSchema,
  deleteAccountSchema,
  type VerifyEmailInput,
  type ResetPasswordWithCodeInput,
  type DeleteAccountInput,
  CLIENT_HEADER,
  NATIVE_CLIENT,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type RegisterInput,
  type LoginInput,
  type PatchMeInput,
  type ChangePasswordInput,
} from '@learn/contracts';
import { AuthService } from '../application/auth.service';
import { PrefsService } from '../application/prefs.service';
import { env } from '../../../environment';

const REFRESH_COOKIE = 'refresh_token';

@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly prefsService: PrefsService,
  ) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  @Throttle(10, 60)
  async register(@Body(zodBody(registerSchema)) body: RegisterInput) {
    // Không cấp phiên: client chuyển sang màn nhập mã OTP (`POST verify-email`).
    return this.auth.register(body);
  }

  @Post('login')
  @UseGuards(RateLimitGuard)
  @Throttle(5, 60)
  async login(
    @Body(zodBody(loginSchema)) body: LoginInput,
    @Res() res: Response,
    @Req() req: Request,
  ) {
    const result = await this.auth.login(body, req.headers['user-agent'] ?? undefined, req.ip);
    return sendSession(req, res, result);
  }

  /** FR-AUTH-07. Công khai (NFR-SEC-11). Cùng một câu trả lời cho mọi email. */
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle(5, 900)
  async forgotPassword(
    @Body(zodBody(forgotPasswordSchema)) body: ForgotPasswordInput,
    @Req() req: Request,
  ) {
    await this.auth.requestPasswordReset(body.email, req.ip);
    return { ok: true };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle(10, 900)
  async resetPassword(
    @Body(zodBody(resetPasswordSchema)) body: ResetPasswordInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.resetPassword(body.token, body.newPassword, req.ip);
    // Mọi phiên đã bị thu hồi ở server; xoá luôn cookie của trình duyệt đang dùng.
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    return { ok: true };
  }

  /** Đặt lại mật khẩu bằng mã 6 số trong thư — dùng trên app mobile. */
  @Post('reset-password-code')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle(10, 900)
  async resetPasswordWithCode(
    @Body(zodBody(resetPasswordWithCodeSchema)) body: ResetPasswordWithCodeInput,
    @Req() req: Request,
  ) {
    await this.auth.resetPasswordWithCode(body.email, body.code, body.newPassword, req.ip);
    return { ok: true };
  }

  /** Công khai: người chưa xác minh chưa có phiên. Cùng một câu trả lời cho mọi email. */
  @Post('verify-email/send')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle(5, 900)
  async sendVerifyEmail(@Body(zodBody(sendVerifyEmailSchema)) body: SendVerifyEmailInput) {
    await this.auth.sendVerificationCodeTo(body.email);
    return { ok: true };
  }

  /** Công khai: đúng mã thì trả phiên đăng nhập như `login`. */
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle(10, 900)
  async verifyEmail(
    @Body(zodBody(verifyEmailSchema)) body: VerifyEmailInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const result = await this.auth.verifyEmail(
      body.email,
      body.code,
      req.headers['user-agent'] ?? undefined,
      req.ip,
    );
    return sendSession(req, res, result);
  }

  /** Xoá tài khoản — App Store / Google Play bắt buộc có trong app. */
  @Delete('me')
  @Auth()
  @UseGuards(RateLimitGuard)
  @Throttle(5, 900)
  async deleteMe(
    @CurrentUser() user: UserContext,
    @Body(zodBody(deleteAccountSchema)) body: DeleteAccountInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.deleteAccount(user.userId, body.password, req.ip);
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    return { ok: true };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    const token = refreshTokenOf(req);
    if (!token) throw ApiError.unauthenticated();
    const result = await this.auth.refresh(token, req.headers['user-agent'] ?? undefined, req.ip);
    return sendSession(req, res, result);
  }

  @Post('logout')
  @Auth()
  async logout(@Req() req: Request, @Res() res: Response) {
    const token = refreshTokenOf(req);
    if (token) await this.auth.revokeToken(token);
    if (!isNativeClient(req)) res.clearCookie(REFRESH_COOKIE, cookieOptions());
    return res.json({ ok: true });
  }

  @Post('logout-all')
  @Auth()
  async logoutAll(@CurrentUser() user: UserContext, @Res() res: Response) {
    await this.auth.revokeAllForUser(user.userId);
    res.clearCookie(REFRESH_COOKIE, cookieOptions());
    return res.json({ ok: true });
  }

  @Get('me')
  @Auth()
  async me(@CurrentUser() user: UserContext) {
    return this.auth.me(user.userId);
  }

  @Patch('me')
  @Auth()
  async patchMe(
    @CurrentUser() user: UserContext,
    @Body(zodBody(patchMeSchema)) body: PatchMeInput,
  ) {
    return this.auth.patchMe(user.userId, body);
  }

  /** Tuỳ chọn học: khoá đang học, mục tiêu phút mỗi ngày (spec §5 5.1, 5.2). */
  @Get('me/prefs')
  @Auth()
  async prefs(@CurrentUser() user: UserContext) {
    return this.prefsService.get(user.userId);
  }

  @Patch('me/prefs')
  @Auth()
  async patchPrefs(
    @CurrentUser() user: UserContext,
    @Body(zodBody(updateUserPrefsSchema)) body: UpdateUserPrefsInput,
  ) {
    return this.prefsService.update(user.userId, body);
  }

  /** Trả phiên mới (cùng dạng `login`): mọi phiên cũ đã bị thu hồi, máy này vẫn đăng nhập. */
  @Post('change-password')
  @Auth()
  @UseGuards(RateLimitGuard)
  @Throttle(5, 60)
  async changePassword(
    @CurrentUser() user: UserContext,
    @Body(zodBody(changePasswordSchema)) body: ChangePasswordInput,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const result = await this.auth.changePassword(
      user.userId,
      body.currentPassword,
      body.newPassword,
      req.headers['user-agent'] ?? undefined,
      req.ip,
    );
    return sendSession(req, res.status(HttpStatus.OK), result);
  }
}

function cookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax';
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000,
  };
}

function attachRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, cookieOptions());
}

/** ADR 016 — app mobile gửi `x-learn-client: native`: refresh token đi qua body, không cookie. */
function isNativeClient(req: Request): boolean {
  return req.headers[CLIENT_HEADER] === NATIVE_CLIENT;
}

/**
 * Refresh token của request. Native: **chỉ** body — không bao giờ đọc cookie, nên script trên web
 * tự đặt header native cũng không đổi được cookie httpOnly thành token đọc được. Web: chỉ cookie.
 */
function refreshTokenOf(req: Request): string | null {
  if (isNativeClient(req)) {
    const parsed = nativeRefreshSchema.safeParse(req.body);
    return parsed.success ? parsed.data.refreshToken : null;
  }
  return (req.cookies?.[REFRESH_COOKIE] as string | undefined) || null;
}

/** Trả phiên mới — web: refresh token vào cookie httpOnly; native: vào body, không set cookie. */
function sendSession(
  req: Request,
  res: Response,
  result: { user: unknown; accessToken: string; refreshToken: string },
) {
  if (isNativeClient(req)) {
    return res.json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  }
  attachRefreshCookie(res, result.refreshToken);
  return res.json({ user: result.user, accessToken: result.accessToken });
}
