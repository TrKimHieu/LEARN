#!/usr/bin/env node
/* global process, performance, fetch, URL, console */
// Smoke test sau triển khai: chỉ dùng GET nên an toàn chạy trên Production.
// Dùng: node tests/smoke/smoke.mjs [baseUrl]   (mặc định http://localhost:8080)
const base = (process.argv[2] || process.env.TEST_BASE_URL || 'http://localhost:8080').replace(
  /\/$/,
  '',
);
const expectGa = process.env.SMOKE_EXPECT_GA === '1';
const checks = [];
const check = (id, name, fn) => checks.push({ id, name, fn });
const get = async (path, init) => {
  const t0 = performance.now();
  const r = await fetch(base + path, { redirect: 'manual', ...init });
  return { r, ms: performance.now() - t0, text: await r.text() };
};
const must = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

check('SMK-01', 'trang đăng nhập trả 200', async () => {
  const { r, text } = await get('/login');
  must(r.status === 200, `status ${r.status}`);
  must(/<html/i.test(text), 'không phải HTML');
});
check('SMK-02', 'trang đăng ký trả 200', async () => {
  must((await get('/register')).r.status === 200, 'status khác 200');
});
check('SMK-03', 'trang bảng giá trả 200', async () => {
  must((await get('/pricing')).r.status === 200, 'status khác 200');
});
check('SMK-04', 'GET /api/v1/health trả ok', async () => {
  const { r, text } = await get('/api/v1/health');
  must(r.status === 200 && JSON.parse(text).status === 'ok', text);
});
check('SMK-05', 'GET /api/v1/health/ready: database, redis, storage đều up', async () => {
  const { r, text } = await get('/api/v1/health/ready');
  const j = JSON.parse(text);
  must(r.status === 200 && Object.values(j.checks).every((v) => v === 'up'), text);
});
check('SMK-06', 'GET /api/v1/meta có apiVersion', async () => {
  const { text } = await get('/api/v1/meta');
  must(JSON.parse(text).apiVersion === 'v1', text);
});
check('SMK-07', 'GET /api/v1/auth/me không token trả 401', async () => {
  must((await get('/api/v1/auth/me')).r.status === 401, 'không trả 401');
});
check('SMK-08', 'GET /api/v1/plans trả danh sách gói không rỗng', async () => {
  const { text } = await get('/api/v1/plans');
  const j = JSON.parse(text);
  must(Array.isArray(j) && j.length > 0, `trả ${text.slice(0, 40)}`);
});
check('SMK-09', 'GET /api/v1/workspace không token trả 401', async () => {
  must((await get('/api/v1/workspace')).r.status === 401, 'không trả 401');
});
check('SMK-10', 'GET /api/v1/decks không token trả 401', async () => {
  must((await get('/api/v1/decks')).r.status === 401, 'không trả 401');
});
check('SMK-11', 'GET /api/v1/admin/metrics không token trả 401', async () => {
  must((await get('/api/v1/admin/metrics')).r.status === 401, 'không trả 401');
});
check('SMK-12', 'trang không tồn tại trả 404 thân thiện, không lộ stack trace', async () => {
  const { r, text } = await get('/trang-khong-ton-tai-smoke');
  must(r.status === 404, `status ${r.status}`);
  must(!/node_modules|at .+\(.+:\d+:\d+\)/.test(text), 'lộ stack trace');
});
check('SMK-13', 'HTTPS (bỏ qua khi chạy máy cục bộ bằng HTTP)', async () => {
  if (new URL(base).hostname === 'localhost') return 'bỏ qua: localhost dùng HTTP';
  must(base.startsWith('https://'), 'không dùng HTTPS');
  const { r } = await get('/', { redirect: 'manual' });
  must(r.status < 500, `status ${r.status}`);
});
check('SMK-14', 'API không lộ header x-powered-by', async () => {
  const { r } = await get('/api/v1/health');
  must(!r.headers.get('x-powered-by'), `x-powered-by=${r.headers.get('x-powered-by')}`);
});
check(
  'SMK-15',
  'thời gian phản hồi: health dưới 1,5 giây, trang đăng nhập dưới 3 giây',
  async () => {
    const h = await get('/api/v1/health');
    const l = await get('/login');
    must(h.ms < 1500, `health ${Math.round(h.ms)}ms`);
    must(l.ms < 3000, `login ${Math.round(l.ms)}ms`);
  },
);
check('SMK-16', 'tập lệnh GA4 được nạp khi đã đặt GA_MEASUREMENT_ID', async () => {
  const { text } = await get('/login');
  const has = /googletagmanager\.com\/gtag\/js/.test(text);
  if (expectGa) must(has, 'thiếu gtag.js dù SMOKE_EXPECT_GA=1');
  return has ? 'đã nạp gtag.js' : 'GA4 đang tắt theo cấu hình (không đặt GA_MEASUREMENT_ID)';
});

let pass = 0;
console.log(`Smoke test ${base}  (${new Date().toISOString()})`);
for (const c of checks) {
  try {
    const note = await c.fn();
    pass++;
    console.log(`  ✓ ${c.id} ${c.name}${note ? `  [${note}]` : ''}`);
  } catch (e) {
    console.log(`  ✗ ${c.id} ${c.name}  -> ${e.message}`);
  }
}
console.log(`\n${pass}/${checks.length} đạt`);
process.exit(pass === checks.length ? 0 : 1);
