import { beforeAll, describe, expect, it } from 'vitest';
import {
  PASSWORD,
  assertLocal,
  http,
  loginAs,
  plantVerifyOtp,
  registerUser,
  resetThrottle,
  uniqueEmail,
  type TestUser,
} from './helpers';

beforeAll(assertLocal);

describe('Xác thực: đăng ký', () => {
  it('TC-AUTH-01 đăng ký đúng dữ liệu trả 201, chưa cấp phiên, role LEARNER, chưa xác thực email', async () => {
    resetThrottle();
    const email = uniqueEmail('reg');
    const r = await http('POST', '/auth/register', {
      body: { email, password: PASSWORD, displayName: 'Nguyễn Văn A' },
    });
    expect(r.status).toBe(201);
    expect(r.body.verificationRequired).toBe(true);
    expect(r.body.accessToken).toBeUndefined();
    expect(r.headers.get('set-cookie')).toBeNull();
    expect(r.body.user).toMatchObject({
      email,
      role: 'LEARNER',
      emailVerifiedAt: null,
      displayName: 'Nguyễn Văn A',
    });
  });
  it('TC-AUTH-02 email đã tồn tại trả 409', async () => {
    const u = await registerUser('dup');
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: u.email, password: PASSWORD, displayName: 'Trùng' },
    });
    expect(r.status).toBe(409);
  });
  it('TC-AUTH-03 email trùng không phân biệt hoa thường', async () => {
    const u = await registerUser('case');
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: u.email.toUpperCase(), password: PASSWORD, displayName: 'Trùng' },
    });
    expect(r.status).toBe(409);
  });
  it('TC-AUTH-04 mật khẩu dưới 8 ký tự trả 400 kèm trường lỗi', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: uniqueEmail(), password: 'ngan', displayName: 'Tên' },
    });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION_FAILED');
    expect(r.body.meta.fields).toHaveProperty('password');
  });
  it('TC-AUTH-05 email sai định dạng trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: 'khong-phai-email', password: PASSWORD, displayName: 'Tên' },
    });
    expect(r.status).toBe(400);
    expect(r.body.meta.fields).toHaveProperty('email');
  });
  it('TC-AUTH-06 tên hiển thị dưới 2 ký tự trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: uniqueEmail(), password: PASSWORD, displayName: 'A' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-AUTH-07 thiếu thân yêu cầu trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/register', { body: {} });
    expect(r.status).toBe(400);
  });
  it('TC-AUTH-08 phản hồi đăng ký không lộ mật khẩu hay băm mật khẩu', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/register', {
      body: { email: uniqueEmail('leak'), password: PASSWORD, displayName: 'Kín' },
    });
    const text = JSON.stringify(r.body);
    expect(text).not.toMatch(/passwordHash|argon2|Passw0rd/);
  });
});

describe('Xác thực: đăng nhập, hồ sơ, làm mới phiên', () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await registerUser('login');
  });

  it('TC-AUTH-09 đăng nhập đúng trả 200 và access token', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/login', {
      body: { email: user.email, password: user.password },
    });
    expect(r.status).toBe(201);
    expect(r.body.accessToken).toMatch(/^eyJ/);
  });
  it('TC-AUTH-10 sai mật khẩu trả 401', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/login', {
      body: { email: user.email, password: 'SaiMatKhau!1' },
    });
    expect(r.status).toBe(401);
  });
  it('TC-AUTH-11 email không tồn tại trả cùng mã lỗi với sai mật khẩu (không lộ email)', async () => {
    resetThrottle();
    const a = await http('POST', '/auth/login', {
      body: { email: user.email, password: 'SaiMatKhau!1' },
    });
    const b = await http('POST', '/auth/login', {
      body: { email: uniqueEmail('none'), password: 'SaiMatKhau!1' },
    });
    expect(b.status).toBe(a.status);
    expect(b.body.code).toBe(a.body.code);
    expect(b.body.detail).toBe(a.body.detail);
  });
  it('TC-AUTH-12 refresh không có cookie trả 401', async () => {
    const r = await http('POST', '/auth/refresh');
    expect(r.status).toBe(401);
  });
  it('TC-AUTH-13 GET /auth/me với token hợp lệ trả hồ sơ, gói FREE và hạn mức', async () => {
    const r = await http('GET', '/auth/me', { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.user.email).toBe(user.email);
    expect(r.body.plan.code).toBe('FREE');
    expect(r.body.usage.COURSES_CREATED).toMatchObject({ used: 0, limit: 3 });
  });
  it('TC-AUTH-14 GET /auth/me không có token trả 401', async () => {
    expect((await http('GET', '/auth/me')).status).toBe(401);
  });
  it('TC-AUTH-15 token sai định dạng trả 401', async () => {
    expect((await http('GET', '/auth/me', { token: 'khong.phai.token' })).status).toBe(401);
  });
  it('TC-AUTH-16 đăng nhập có đặt cookie refresh HttpOnly', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/login', {
      body: { email: user.email, password: user.password },
    });
    const cookie = r.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
  });
  it('TC-AUTH-17 refresh với cookie hợp lệ cấp access token mới', async () => {
    resetThrottle();
    const login = await http('POST', '/auth/login', {
      body: { email: user.email, password: user.password },
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
    const r = await http('POST', '/auth/refresh', { headers: { cookie } });
    expect(r.status).toBe(201);
    expect(r.body.accessToken).toMatch(/^eyJ/);
  });
  it('TC-AUTH-18 sau khi đăng xuất, cookie refresh cũ không dùng được nữa', async () => {
    resetThrottle();
    const login = await http('POST', '/auth/login', {
      body: { email: user.email, password: user.password },
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
    const out = await http('POST', '/auth/logout', { token: user.token, headers: { cookie } });
    expect(out.status).toBeLessThan(300);
    const r = await http('POST', '/auth/refresh', { headers: { cookie } });
    expect(r.status).toBe(401);
  });
  it('TC-AUTH-19 email đăng nhập không phân biệt hoa thường', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/login', {
      body: { email: user.email.toUpperCase(), password: user.password },
    });
    expect(r.status).toBe(201);
  });
  it('TC-AUTH-20 thời hạn access token không quá 15 phút', async () => {
    const [, payload] = user.token.split('.');
    const { iat, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    expect(exp - iat).toBeLessThanOrEqual(15 * 60);
  });
});

describe('Xác thực: cập nhật hồ sơ và mật khẩu', () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await registerUser('prof');
  });

  it('TC-AUTH-21 đổi tên hiển thị', async () => {
    const r = await http('PATCH', '/auth/me', {
      token: user.token,
      body: { displayName: 'Tên mới' },
    });
    expect(r.status).toBe(200);
    const me = await http('GET', '/auth/me', { token: user.token });
    expect(me.body.user.displayName).toBe('Tên mới');
  });
  it('TC-AUTH-22 đổi ngôn ngữ sang en', async () => {
    const r = await http('PATCH', '/auth/me', { token: user.token, body: { locale: 'en' } });
    expect(r.status).toBe(200);
    expect((await http('GET', '/auth/me', { token: user.token })).body.user.locale).toBe('en');
  });
  it('TC-AUTH-23 ngôn ngữ không hỗ trợ trả 400', async () => {
    expect(
      (await http('PATCH', '/auth/me', { token: user.token, body: { locale: 'fr' } })).status,
    ).toBe(400);
  });
  it('TC-AUTH-24 trường lạ (role) bị từ chối, không leo thang quyền', async () => {
    const r = await http('PATCH', '/auth/me', { token: user.token, body: { role: 'ADMIN' } });
    expect(r.status).toBe(400);
    expect((await http('GET', '/auth/me', { token: user.token })).body.user.role).toBe('LEARNER');
  });
  it('TC-AUTH-25 đổi mật khẩu với mật khẩu hiện tại sai bị từ chối', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/change-password', {
      token: user.token,
      body: { currentPassword: 'Sai!Sai!1', newPassword: 'MatKhauMoi!1' },
    });
    expect([400, 401, 403]).toContain(r.status);
  });
  it('TC-AUTH-26 đổi mật khẩu thành công thì mật khẩu cũ hết hiệu lực', async () => {
    resetThrottle();
    const u = await registerUser('chg');
    const r = await http('POST', '/auth/change-password', {
      token: u.token,
      body: { currentPassword: u.password, newPassword: 'MatKhauMoi!1' },
    });
    expect(r.status).toBeLessThan(300);
    resetThrottle();
    expect(
      (await http('POST', '/auth/login', { body: { email: u.email, password: u.password } }))
        .status,
    ).toBe(401);
    expect(await loginAs(u.email, 'MatKhauMoi!1')).toMatch(/^eyJ/);
  });
  it('TC-AUTH-27 mật khẩu mới dưới 8 ký tự trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/change-password', {
      token: user.token,
      body: { currentPassword: user.password, newPassword: 'ngan' },
    });
    expect(r.status).toBe(400);
  });
});

describe('Xác thực: quên mật khẩu, xác minh email, xóa tài khoản', () => {
  it('TC-AUTH-28 forgot-password luôn trả 200 kể cả khi email không tồn tại', async () => {
    resetThrottle();
    const a = await http('POST', '/auth/forgot-password', {
      body: { email: uniqueEmail('ghost') },
    });
    const u = await registerUser('forgot');
    const b = await http('POST', '/auth/forgot-password', { body: { email: u.email } });
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
  });
  it('TC-AUTH-29 reset-password với token sai bị từ chối', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/reset-password', {
      body: { token: 'x'.repeat(40), newPassword: 'MatKhauMoi!1' },
    });
    expect([400, 401, 404]).toContain(r.status);
  });
  it('TC-AUTH-30 reset-password với token quá ngắn trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/reset-password', {
      body: { token: 'ngan', newPassword: 'MatKhauMoi!1' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-AUTH-31 mã xác minh email không đúng 6 chữ số trả 400', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/verify-email', {
      body: { email: uniqueEmail('verify'), code: '12ab' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-AUTH-32 chưa xác minh: đăng nhập bị chặn 403, mã sai không mở khoá, mã đúng cấp phiên', async () => {
    resetThrottle();
    const email = uniqueEmail('verify2');
    const reg = await http('POST', '/auth/register', {
      body: { email, password: PASSWORD, displayName: 'Chưa Xác Minh' },
    });
    expect(reg.status).toBe(201);

    const blocked = await http('POST', '/auth/login', { body: { email, password: PASSWORD } });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(blocked.body.accessToken).toBeUndefined();

    plantVerifyOtp(reg.body.user.id, '135790');
    resetThrottle();
    const wrong = await http('POST', '/auth/verify-email', { body: { email, code: '000000' } });
    expect(wrong.status).toBe(400);

    const ok = await http('POST', '/auth/verify-email', { body: { email, code: '135790' } });
    expect(ok.status).toBe(200);
    expect(ok.body.user.emailVerifiedAt).not.toBeNull();
    expect((await http('GET', '/auth/me', { token: ok.body.accessToken })).status).toBe(200);

    // Mã đã dùng không dùng lại được; đăng nhập giờ thông.
    const reuse = await http('POST', '/auth/verify-email', { body: { email, code: '135790' } });
    expect(reuse.status).toBe(400);
    expect(await loginAs(email, PASSWORD)).toMatch(/^eyJ/);
  });
  it('TC-AUTH-32b xin lại mã với email lạ vẫn trả 200 (không lộ email)', async () => {
    resetThrottle();
    const r = await http('POST', '/auth/verify-email/send', {
      body: { email: uniqueEmail('ghost') },
    });
    expect(r.status).toBe(200);
  });
  it('TC-AUTH-33 xóa tài khoản với mật khẩu sai bị từ chối', async () => {
    const u = await registerUser('del1');
    resetThrottle();
    const r = await http('DELETE', '/auth/me', { token: u.token, body: { password: 'Sai!Sai!1' } });
    expect([400, 401, 403]).toContain(r.status);
  });
  it('TC-AUTH-34 xóa tài khoản đúng mật khẩu thì không đăng nhập lại được', async () => {
    const u = await registerUser('del2');
    resetThrottle();
    const r = await http('DELETE', '/auth/me', { token: u.token, body: { password: u.password } });
    expect(r.status).toBeLessThan(300);
    resetThrottle();
    expect(
      (await http('POST', '/auth/login', { body: { email: u.email, password: u.password } }))
        .status,
    ).toBe(401);
  });
  it('TC-AUTH-35 logout-all vô hiệu hóa cookie refresh của mọi phiên', async () => {
    const u = await registerUser('all');
    resetThrottle();
    const login = await http('POST', '/auth/login', {
      body: { email: u.email, password: u.password },
    });
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
    const out = await http('POST', '/auth/logout-all', { token: u.token });
    expect(out.status).toBeLessThan(300);
    expect((await http('POST', '/auth/refresh', { headers: { cookie } })).status).toBe(401);
  });
});
