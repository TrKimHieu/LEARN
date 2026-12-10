import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Test giao diện import component thật, nên phải hiểu alias `@/` như Next.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Component Next dùng JSX runtime tự động (không import React), Vitest cũng phải vậy.
  esbuild: { jsx: 'automatic' },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Vitest không chạy nhầm test Playwright trong e2e/.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
