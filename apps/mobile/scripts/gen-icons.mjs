/**
 * Sinh toàn bộ icon PNG của app từ hoạ tiết logo trong `assets/logo/learn-mark.svg`.
 *
 * Chạy: `npm run icons -w apps/mobile`
 *
 * `sharp` là dependency bắc cầu của `next` (apps/web) trong workspace này; script dùng bản
 * đã cài ở root thay vì thêm một dependency trùng. Nếu workspace đổi cách cài, thêm
 * `sharp` vào devDependencies của apps/mobile.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.resolve(here, '../assets');

const PAPER = '#faf8f5';
const INK = '#1e2233';

/** Hoạ tiết gốc (toạ độ 1024) — khớp `assets/logo/learn-mark.svg`. */
function artwork() {
  return `
    <circle cx="660" cy="700" r="500" fill="${INK}" />
    <ellipse cx="455" cy="585" rx="58" ry="118" transform="rotate(-28 455 585)" fill="${PAPER}" />
    <ellipse cx="705" cy="420" rx="58" ry="118" transform="rotate(-38 705 420)" fill="${PAPER}" />`;
}

/** Icon phủ kín khung (iOS tự bo góc): nền kem tràn viền + mascot nhô từ góc dưới phải. */
function fullBleedSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="${PAPER}" />
    <g clip-path="url(#c)">${artwork()}</g>
    <defs><clipPath id="c"><rect width="1024" height="1024" /></clipPath></defs>
  </svg>`;
}

/** Logo có ô bo góc — dùng cho splash và favicon web. */
function tileSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <rect x="32" y="32" width="960" height="960" rx="210" fill="${PAPER}" />
    <g clip-path="url(#c)">${artwork()}</g>
    <defs><clipPath id="c"><rect x="32" y="32" width="960" height="960" rx="210" /></clipPath></defs>
  </svg>`;
}

/** Lớp trước của Android adaptive icon: nền trong suốt, màu nền do app.json lo. */
function foregroundSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <g clip-path="url(#c)">${artwork()}</g>
    <defs><clipPath id="c"><rect width="1024" height="1024" /></clipPath></defs>
  </svg>`;
}

/** Icon đơn sắc Android 13+: một khối trắng, mắt khoét rỗng để hệ thống tự tô màu. */
function monochromeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <defs>
      <mask id="eyes">
        <rect width="1024" height="1024" fill="#fff" />
        <ellipse cx="455" cy="585" rx="58" ry="118" transform="rotate(-28 455 585)" fill="#000" />
        <ellipse cx="705" cy="420" rx="58" ry="118" transform="rotate(-38 705 420)" fill="#000" />
      </mask>
      <clipPath id="c"><rect width="1024" height="1024" /></clipPath>
    </defs>
    <g clip-path="url(#c)" mask="url(#eyes)">
      <circle cx="660" cy="700" r="500" fill="#fff" />
    </g>
  </svg>`;
}

const png = (svg) => sharp(Buffer.from(svg));

const outputs = [
  ['icon.png', () => png(fullBleedSvg()).flatten({ background: PAPER })],
  ['splash-icon.png', () => png(tileSvg())],
  ['favicon.png', () => png(tileSvg()).resize(64, 64)],
  ['android-icon-foreground.png', () => png(foregroundSvg())],
  ['android-icon-monochrome.png', () => png(monochromeSvg())],
  [
    'android-icon-background.png',
    () => sharp({ create: { width: 1024, height: 1024, channels: 4, background: PAPER } }),
  ],
];

for (const [name, render] of outputs) {
  const file = path.join(assets, name);
  await render().png().toFile(file);
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
