import { defineConfig } from 'vitest/config';

/** Test API hộp đen: gọi HTTP qua Caddy (mặc định http://localhost:8080), cần stack Docker đang chạy. */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/api/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Một worker: các nhóm test dùng chung hạn mức tần suất theo IP nên chạy tuần tự.
    fileParallelism: false,
    reporters: ['default', ['json', { outputFile: 'docs/testing/ket-qua-api.json' }]],
  },
});
