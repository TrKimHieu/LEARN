import { defineConfig } from '@playwright/test';

/** E2E giao diện: điều khiển Microsoft Edge, cần stack Docker chạy tại http://localhost:8080. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'docs/testing/ket-qua-e2e.json' }]],
  use: {
    baseURL: process.env.TEST_BASE_URL || 'http://localhost:8080',
    channel: 'msedge',
    locale: 'vi-VN',
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    {
      name: 'desktop-1440',
      testMatch: /desktop(\.probe)?\.spec\.ts/,
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile-390',
      testMatch: /mobile\.spec\.ts/,
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
});
