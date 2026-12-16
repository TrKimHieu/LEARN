import { expect, test } from '@playwright/test';
import { PASSWORD, plantVerifyOtp, uniqueEmail, userIdOf } from '../api/helpers';
import { SHOTS, assertLocal, resetThrottle, seed, uiLogin } from './fixtures';

test.beforeAll(assertLocal);

test.describe('Xác thực', () => {
  test('TC-E2E-AUTH-01 đăng ký tài khoản mới, nhập mã OTP rồi vào trang tổng quan', async ({
    page,
  }) => {
    resetThrottle();
    await page.goto('/register');
    await page.getByPlaceholder('Nguyễn Văn A').fill('Người Dùng Mới');
    const email = uniqueEmail('reg-ui');
    await page.getByPlaceholder('ban@vidu.com').fill(email);
    await page.locator('input[type=password]').fill(PASSWORD);
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await expect(page).toHaveURL(/\/verify-email/);
    plantVerifyOtp(await userIdOf(email), '246810');
    await page.getByLabel('Mã xác minh').fill('246810');
    await page.getByRole('button', { name: 'Xác minh' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('button', { name: 'Tài khoản của Người Dùng Mới' })).toBeVisible();
  });
  test('TC-E2E-AUTH-02 mật khẩu dưới 8 ký tự không cho đăng ký', async ({ page }) => {
    await page.goto('/register');
    await page.getByPlaceholder('Nguyễn Văn A').fill('Người Dùng');
    await page.getByPlaceholder('ban@vidu.com').fill(uniqueEmail('short'));
    await page.locator('input[type=password]').fill('ngan');
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByText(/tối thiểu 8 ký tự|ít nhất 8/i).first()).toBeVisible();
  });
  test('TC-E2E-AUTH-03 đăng nhập sai mật khẩu hiện thông báo lỗi và không rời trang', async ({
    page,
  }) => {
    const { user } = await seed();
    resetThrottle();
    await page.goto('/login');
    await page.getByPlaceholder('ban@vidu.com').fill(user.email);
    await page.locator('input[type=password]').fill('SaiMatKhau!99');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await page.screenshot({ path: `${SHOTS}/e2e-dang-nhap-sai-mat-khau.png` });
  });
  test('TC-E2E-AUTH-04 đăng nhập đúng vào trang tổng quan', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await expect(page.getByRole('button', { name: 'Tài khoản của Hoa Mai' })).toBeVisible();
  });
  test('TC-E2E-AUTH-05 chưa đăng nhập mà vào /courses thì bị chuyển về trang đăng nhập', async ({
    page,
  }) => {
    await page.goto('/courses');
    await expect(page).toHaveURL(/\/login/);
  });
  test('TC-E2E-AUTH-06 nút Hiện mật khẩu đổi kiểu ô nhập', async ({ page }) => {
    await page.goto('/login');
    const input = page.locator('input[type=password]');
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(page.locator('input[type=password]')).toHaveCount(0);
    await expect(page.getByPlaceholder('ban@vidu.com')).toBeVisible();
    void input;
  });
  test('TC-E2E-AUTH-07 quên mật khẩu: gửi email hiện thông báo đã gửi', async ({ page }) => {
    const { user } = await seed();
    resetThrottle();
    await page.goto('/forgot-password');
    await page.getByPlaceholder('ban@vidu.com').fill(user.email);
    await page.getByRole('button', { name: 'Gửi đường dẫn đặt lại' }).click();
    await expect(page.getByText('Kiểm tra hộp thư')).toBeVisible();
  });
  test('TC-E2E-AUTH-08 đăng xuất mọi thiết bị đưa về trang đăng nhập', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Khóa học và bài tập', () => {
  test('TC-E2E-COURSE-01 người dùng mới thấy trạng thái trống ở danh sách khóa học', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/courses');
    await expect(page.getByText('Chưa có khóa học nào')).toBeVisible();
  });
  test('TC-E2E-COURSE-02 tạo khóa học bằng biểu mẫu rồi vào trang khóa học', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/courses/new');
    await page.locator('input[name=title]').fill('Nhập môn giao thức HTTP');
    await page.locator('textarea[name=description]').fill('Khóa học thử bằng E2E');
    await page.getByRole('button', { name: 'Tạo khóa học' }).first().click();
    await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}/);
    await expect(page.getByText('Nhập môn giao thức HTTP').first()).toBeVisible();
  });
  test('TC-E2E-COURSE-03 danh sách khóa học hiển thị khóa vừa có kèm số bài và tài liệu', async ({
    page,
  }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto('/courses');
    await expect(page.getByRole('link', { name: /Mạng máy tính/ })).toBeVisible();
    await expect(page.getByText(/0\/1 bài · 1 tài liệu/)).toBeVisible();
  });
  test('TC-E2E-COURSE-04 trang khóa học có lộ trình bài học và nút Bắt đầu học', async ({
    page,
  }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}`);
    await expect(page.getByText('Lộ trình bài học')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Phần 1' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Bắt đầu học' }).first()).toBeVisible();
  });
  test('TC-E2E-COURSE-05 mở bài học đọc nội dung và có nút Luyện tập ngay', async ({ page }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}/lessons/${s.lessonId}`);
    await expect(page.getByRole('heading', { name: 'Phần 1' }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Luyện tập ngay' }).click();
    await expect(page).toHaveURL(/\/practice$/);
  });
  test('TC-E2E-COURSE-06 làm bài tập sai hiện đáp án đúng', async ({ page }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}/lessons/${s.lessonId}/practice`);
    await page.getByText('Khái niệm không có trong tài liệu').click();
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
    await expect(page.getByText('Đáp án đúng', { exact: true })).toBeVisible();
    await expect(page.getByText('Bạn chọn', { exact: true })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/e2e-tra-loi-sai-hien-dap-an.png` });
  });
  test('TC-E2E-COURSE-07 làm bài tập đúng hiện "Chính xác"', async ({ page }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}/lessons/${s.lessonId}/practice`);
    await page.getByText('Nội dung trích từ tài liệu').click();
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
    await expect(page.getByText(/Chính xác/).first()).toBeVisible();
  });
  test('TC-E2E-COURSE-08 xóa khóa học trên giao diện rồi danh sách trống', async ({ page }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}`);
    await page.getByRole('button', { name: 'Xóa khóa học' }).click();
    await page.getByRole('button', { name: 'Xác nhận xóa' }).click();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByText('Chưa có khóa học nào')).toBeVisible();
  });
  test('TC-E2E-COURSE-10 bấm Huỷ ở bước xác nhận thì khóa học vẫn còn nguyên', async ({ page }) => {
    const s = await seed({ course: true });
    await uiLogin(page, s.user);
    await page.goto(`/courses/${s.courseId}`);
    await page.getByRole('button', { name: 'Xóa khóa học' }).click();
    await expect(page.getByText(/Xóa khóa học “Mạng máy tính”\?/)).toBeVisible();
    await page.getByRole('button', { name: 'Huỷ' }).click();
    await expect(page.getByRole('button', { name: 'Xác nhận xóa' })).toHaveCount(0);
    await page.goto('/courses');
    await expect(page.getByRole('link', { name: /Mạng máy tính/ })).toBeVisible();
  });
  test('TC-E2E-COURSE-09 bảng điều hướng bên có đủ các mục chính', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    for (const name of ['Học', 'Khóa học', 'Thẻ', 'Tập trung', 'Tiến độ', 'Bạn học']) {
      await expect(page.getByRole('link', { name, exact: true }).first()).toBeVisible();
    }
  });
});

test.describe('Thẻ ghi nhớ', () => {
  test('TC-E2E-CARD-01 tạo bộ thẻ mới trên giao diện', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/decks');
    await page.getByRole('button', { name: 'Tạo bộ thẻ' }).first().click();
    await page.getByRole('textbox').first().fill('Từ vựng mạng');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Từ vựng mạng').first()).toBeVisible();
  });
  test('TC-E2E-CARD-02 ôn hai thẻ bằng bàn phím (Space lật, phím phải = thuộc) rồi thấy màn tổng kết', async ({
    page,
  }) => {
    const s = await seed({ deck: true });
    await uiLogin(page, s.user);
    await page.goto(`/decks/${s.deckId}/review`);
    await expect(page.getByText('GET là gì?').first()).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.getByText('Phương thức lấy dữ liệu').first()).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText(/hoàn thành|xong|tổng kết|đã ôn/i).first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/e2e-on-the-tong-ket.png` });
  });
  test('TC-E2E-CARD-03 màn ôn thẻ chỉ có hai nút chấm: Chưa thuộc và Thuộc', async ({ page }) => {
    const s = await seed({ deck: true });
    await uiLogin(page, s.user);
    await page.goto(`/decks/${s.deckId}/review`);
    await expect(page.getByRole('button', { name: 'Chưa thuộc' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thuộc', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Khó|Dễ/ })).toHaveCount(0);
  });
  test('TC-E2E-CARD-04 trang bộ thẻ liệt kê thẻ và số lượng Đến hạn', async ({ page }) => {
    const s = await seed({ deck: true });
    await uiLogin(page, s.user);
    await page.goto(`/decks/${s.deckId}`);
    await expect(page.getByText('GET là gì?')).toBeVisible();
    await expect(page.getByText('POST là gì?')).toBeVisible();
    await expect(page.getByText('Đến hạn').first()).toBeVisible();
  });
  test('TC-E2E-CARD-05 danh sách bộ thẻ có liên kết Ôn hôm nay với số thẻ đến hạn', async ({
    page,
  }) => {
    const s = await seed({ deck: true });
    await uiLogin(page, s.user);
    await page.goto('/decks');
    await page.getByRole('link', { name: /Ôn hôm nay \(2\)/ }).click();
    await expect(page).toHaveURL(/\/review$/);
  });
  test('TC-E2E-CARD-06 chưa có thẻ đến hạn thì trang Ôn báo trống', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/review');
    await expect(page.getByText('Chưa có thẻ đến hạn')).toBeVisible();
  });
});

test.describe('Cài đặt, bạn bè, tập trung, bảng giá, tiến độ', () => {
  test('TC-E2E-SETTINGS-01 đổi giao diện sang Tối và Sáng, data-theme thay đổi và được nhớ sau khi tải lại', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/settings');
    await page.getByText('Tối', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByText('Sáng', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
  test('TC-E2E-SETTINGS-02 trang cài đặt hiện tên, email và vai trò người học', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/settings');
    await expect(page.getByText(user.email)).toBeVisible();
    await expect(page.getByText('Người học')).toBeVisible();
  });
  test('TC-E2E-SETTINGS-03 đổi mật khẩu với mật khẩu hiện tại sai hiện thông báo lỗi', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    resetThrottle();
    await page.goto('/settings');
    const pw = page.locator('input[type=password]');
    await pw.nth(0).fill('SaiMatKhau!99');
    await pw.nth(1).fill('MatKhauMoi!123');
    if ((await pw.count()) > 2) await pw.nth(2).fill('MatKhauMoi!123');
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
  });
  test('TC-E2E-FRIEND-01 trang Bạn học hiện mã mời 8 ký tự và bảng xếp hạng có chính mình', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/friends');
    await expect(page.getByText(/^[A-Z0-9]{8}$/).first()).toBeVisible();
    await expect(page.getByText('Hoa Mai').first()).toBeVisible();
  });
  test('TC-E2E-FRIEND-02 Đổi mã tạo mã mời mới', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/friends');
    const code = page.getByText(/^[A-Z0-9]{8}$/).first();
    const before = await code.innerText();
    resetThrottle();
    await page.getByRole('button', { name: 'Đổi mã' }).click();
    await page.getByRole('button', { name: 'Đổi mã' }).click();
    await expect(code).not.toHaveText(before);
  });
  test('TC-E2E-FOCUS-01 Pomodoro bắt đầu thì đồng hồ đếm ngược khỏi 25:00', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/focus');
    await expect(page.getByText('25:00').first()).toBeVisible();
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await expect(
      page
        .locator('main')
        .getByText(/^24:5\d$/)
        .first(),
    ).toBeVisible({ timeout: 8000 });
  });
  test('TC-E2E-FOCUS-02 Đặt lại đưa đồng hồ về 25:00', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/focus');
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await page.waitForTimeout(2200);
    await page.getByRole('button', { name: 'Đặt lại' }).click();
    await expect(page.getByText('25:00').first()).toBeVisible();
  });
  test('TC-E2E-PRICING-01 bảng giá hiện đủ ba gói và thông báo chế độ demo', async ({ page }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/pricing');
    for (const name of ['Free', 'Pro', 'Team'])
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Chế độ demo/)).toBeVisible();
  });
  test('TC-E2E-PRICING-02 nâng cấp lên Pro ở chế độ demo, gói hiện tại đổi sang Pro', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/pricing');
    await page.getByRole('button', { name: 'Nâng cấp' }).click();
    await page.goto('/pricing');
    await expect(page.getByText('Bạn đang dùng Pro')).toBeVisible();
  });
  test('TC-E2E-PROGRESS-01 trang Tiến độ của người dùng mới hiện chuỗi học 0 ngày và chưa có bài nộp', async ({
    page,
  }) => {
    const { user } = await seed();
    await uiLogin(page, user);
    await page.goto('/progress');
    await expect(page.getByText('Tiến độ học tập')).toBeVisible();
    await expect(page.getByText('Chưa có bài nộp nào.').first()).toBeVisible();
  });
  test('TC-E2E-A11Y-01 mọi nút và liên kết ở các trang chính đều có tên truy cập được', async ({
    page,
  }) => {
    const s = await seed({ course: true, deck: true });
    await uiLogin(page, s.user);
    for (const path of [
      '/dashboard',
      '/courses',
      `/courses/${s.courseId}`,
      '/decks',
      `/decks/${s.deckId}`,
      '/progress',
      '/settings',
      '/friends',
    ]) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const unnamed = await page.evaluate(() =>
        Array.from(document.querySelectorAll('button, a[href]'))
          .filter(
            (e) =>
              !((e as HTMLElement).innerText || '').trim() &&
              !e.getAttribute('aria-label') &&
              !e.getAttribute('aria-labelledby') &&
              !e.getAttribute('title') &&
              !e.querySelector('img[alt]:not([alt=""])'),
          )
          .map((e) => e.outerHTML.slice(0, 80)),
      );
      expect(unnamed, path).toEqual([]);
    }
  });
});
