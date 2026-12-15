import { expect, test, type Page } from '@playwright/test';
import { SHOTS, assertLocal, noHorizontalScroll, seed, uiLogin, type Seed } from './fixtures';

test.beforeAll(assertLocal);

/** Màn hình 390 px: không tràn ngang; trang trong app có thanh điều hướng dưới cùng. */
async function expectFits(page: Page) {
  await page.waitForLoadState('networkidle');
  expect(await noHorizontalScroll(page), 'trang bị tràn ngang').toBe(true);
}
async function expectBottomNav(page: Page) {
  const link = page.getByRole('link', { name: 'Khóa học', exact: true }).last();
  await expect(link).toBeVisible();
  const box = (await link.boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(box.y, 'thanh điều hướng phải nằm sát đáy màn hình').toBeGreaterThan(vh - 140);
}

let s: Seed;
test.beforeAll(async () => {
  s = await seed({ course: true, deck: true });
});
test.beforeEach(async ({ page }, info) => {
  if (!/RESP-0[1-3]\b/.test(info.title)) await uiLogin(page, s.user);
});

test.describe('Giao diện 390 px', () => {
  test('TC-E2E-RESP-01 trang đăng nhập vừa màn hình và dùng được', async ({ page }) => {
    await page.goto('/login');
    await expectFits(page);
    await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/e2e-390-dang-nhap.png` });
  });
  test('TC-E2E-RESP-02 trang đăng ký vừa màn hình', async ({ page }) => {
    await page.goto('/register');
    await expectFits(page);
    await expect(page.getByRole('button', { name: 'Tạo tài khoản' })).toBeVisible();
  });
  test('TC-E2E-RESP-03 trang bảng giá vừa màn hình', async ({ page }) => {
    await page.goto('/pricing');
    await expectFits(page);
    await expect(page.getByText('Pro', { exact: true }).first()).toBeVisible();
  });
  test('TC-E2E-RESP-04 trang tổng quan: không tràn ngang, có thanh điều hướng dưới', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expectFits(page);
    await expectBottomNav(page);
    await page.screenshot({ path: `${SHOTS}/e2e-390-tong-quan.png` });
  });
  test('TC-E2E-RESP-05 danh sách khóa học vừa màn hình', async ({ page }) => {
    await page.goto('/courses');
    await expectFits(page);
    await expect(page.getByRole('link', { name: /Mạng máy tính/ })).toBeVisible();
    await expectBottomNav(page);
  });
  test('TC-E2E-RESP-06 trang khóa học vừa màn hình', async ({ page }) => {
    await page.goto(`/courses/${s.courseId}`);
    await expectFits(page);
    await expect(page.getByText('Lộ trình bài học')).toBeVisible();
  });
  test('TC-E2E-RESP-07 trang bài học vừa màn hình', async ({ page }) => {
    await page.goto(`/courses/${s.courseId}/lessons/${s.lessonId}`);
    await expectFits(page);
    await expect(page.getByRole('heading', { name: 'Phần 1' }).first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/e2e-390-bai-hoc.png` });
  });
  test('TC-E2E-RESP-08 trang luyện tập vừa màn hình và chọn được đáp án', async ({ page }) => {
    await page.goto(`/courses/${s.courseId}/lessons/${s.lessonId}/practice`);
    await expectFits(page);
    await page.getByText('Nội dung trích từ tài liệu').click();
    await expect(page.getByRole('button', { name: 'Kiểm tra', exact: true })).toBeVisible();
  });
  test('TC-E2E-RESP-09 danh sách bộ thẻ vừa màn hình', async ({ page }) => {
    await page.goto('/decks');
    await expectFits(page);
    await expect(page.getByRole('link', { name: /Bộ HTTP/ })).toBeVisible();
    await expectBottomNav(page);
  });
  test('TC-E2E-RESP-10 trang bộ thẻ vừa màn hình', async ({ page }) => {
    await page.goto(`/decks/${s.deckId}`);
    await expectFits(page);
    await expect(page.getByText('GET là gì?')).toBeVisible();
  });
  test('TC-E2E-RESP-11 màn ôn thẻ vừa màn hình, lật thẻ và chấm được bằng nút', async ({
    page,
  }) => {
    await page.goto(`/decks/${s.deckId}/review`);
    await expectFits(page);
    await expect(page.getByText('GET là gì?').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Chưa thuộc' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thuộc', exact: true })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/e2e-390-on-the.png` });
  });
  test('TC-E2E-RESP-12 trang tiến độ vừa màn hình', async ({ page }) => {
    await page.goto('/progress');
    await expectFits(page);
    await expect(page.getByText('Tiến độ học tập')).toBeVisible();
  });
  test('TC-E2E-RESP-13 trang cài đặt vừa màn hình', async ({ page }) => {
    await page.goto('/settings');
    await expectFits(page);
    await expect(page.getByText(s.user.email)).toBeVisible();
  });
  test('TC-E2E-RESP-14 trang bạn học vừa màn hình', async ({ page }) => {
    await page.goto('/friends');
    await expectFits(page);
    await expect(page.getByText(/^[A-Z0-9]{8}$/).first()).toBeVisible();
  });
  test('TC-E2E-RESP-15 trang tập trung vừa màn hình, đồng hồ 25:00', async ({ page }) => {
    await page.goto('/focus');
    await expectFits(page);
    await expect(page.locator('main').getByText('25:00').first()).toBeVisible();
  });
});
