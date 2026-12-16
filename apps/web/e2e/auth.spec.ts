import { expect, test } from '@playwright/test';

test.describe('xác thực người dùng', () => {
  test('trang đăng nhập hiển thị đầy đủ biểu mẫu', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Đăng ký miễn phí' })).toBeVisible();
  });

  test('gửi biểu mẫu đăng nhập rỗng thì báo lỗi đúng ô email', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();

    await expect(page.locator('#email-error')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Email')).toBeFocused();
  });

  test('nút ẩn/hiện mật khẩu hoạt động trên trình duyệt thật', async ({ page }) => {
    await page.goto('/login');
    const password = page.getByLabel('Mật khẩu', { exact: true });

    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
    await expect(password).toHaveAttribute('type', 'password');
  });

  test('gửi biểu mẫu đăng ký rỗng thì báo lỗi cả ba ô', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Tạo tài khoản' })).toBeVisible();
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();

    await expect(page.locator('#displayName-error')).toBeVisible();
    await expect(page.locator('#email-error')).toBeVisible();
    await expect(page.locator('#password-error')).toBeVisible();
  });

  test('trang bảng giá mở được khi chưa đăng nhập', async ({ page }) => {
    await page.goto('/pricing');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/pricing$/);
  });
});
