import { expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import {
  addCard,
  assertLocal,
  courseWithLessons,
  createDeck,
  http,
  registerUser,
  resetThrottle,
  type TestUser,
} from '../api/helpers';

export { assertLocal };
export const SHOTS = 'docs/testing/e2e-anh';
mkdirSync(SHOTS, { recursive: true });

export interface Seed {
  user: TestUser;
  courseId?: string;
  lessonId?: string;
  deckId?: string;
}

/** Tạo người dùng qua API; tùy chọn có khóa học (bài học do LLM mock sinh) và bộ thẻ 2 thẻ. */
export async function seed(opts: { course?: boolean; deck?: boolean } = {}): Promise<Seed> {
  assertLocal();
  const user = await registerUser('e2e', 'Hoa Mai');
  const s: Seed = { user };
  if (opts.course) {
    const c = await courseWithLessons(user.token);
    s.courseId = c.course.id;
    s.lessonId = c.lessons[0].id;
  }
  if (opts.deck) {
    const d = await createDeck(user.token, 'Bộ HTTP');
    await addCard(user.token, d.id, 'GET là gì?', 'Phương thức lấy dữ liệu');
    await addCard(user.token, d.id, 'POST là gì?', 'Phương thức gửi dữ liệu');
    s.deckId = d.id;
  }
  return s;
}

export async function uiLogin(page: Page, user: { email: string; password: string }) {
  // Hộp thoại nhắc học hằng ngày (nhân vật mascot) có thể bật lên che nút bấm: tự đóng bằng "Để sau".
  await page.addLocatorHandler(page.getByRole('button', { name: 'Để sau' }), async (btn) => {
    await btn.click();
  });
  resetThrottle();
  await page.goto('/login');
  await page.getByPlaceholder('ban@vidu.com').fill(user.email);
  await page.locator('input[type=password]').fill(user.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

export { http, resetThrottle };
