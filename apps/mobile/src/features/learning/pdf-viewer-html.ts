export type PdfViewerOptions = {
  libSource: string;
  workerSource: string;
  /** Trang bắt đầu của đoạn trích (từ 1); null = trang 1. */
  page: number | null;
  /** Trang cuối của đoạn trích; tìm đoạn trích trên các trang page..pageTo. */
  pageTo: number | null;
  /** Đoạn trích đã chuẩn hoá (`searchableQuote`); rỗng = chỉ nhảy trang. */
  quote: string;
  /** Màu tô sáng (rgba). */
  highlight: string;
  background: string;
};

// JSON an toàn khi nhúng vào <script>: không để lọt "</script" hay "<!--".
function embed(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * Mục chữ nào của trang phủ đoạn trích: khớp phần đầu (80 → 40 → 20 ký tự). So chữ không kể khoảng
 * trắng, vì pdf.js chèn mục rỗng ở dòng trống và có khi cắt đôi một từ. Để dạng chuỗi vì chạy trong
 * WebView; Hermes không giữ mã nguồn của hàm.
 */
export const MATCH_ITEMS_SOURCE = `function matchItems(strs, quote) {
  const squeeze = (s) => s.normalize('NFC').replace(/\\s+/g, '').toLowerCase();
  const q = squeeze(quote);
  let text = '';
  const spans = strs.map((s, i) => {
    const start = text.length;
    text += squeeze(s);
    return { i, start, end: text.length };
  });
  let at = -1;
  for (const len of [80, 40, 20]) {
    const probe = q.slice(0, len);
    if (probe.length < 6) break;
    at = text.indexOf(probe);
    if (at >= 0) break;
  }
  if (at < 0) return [];
  const end = at + q.length;
  return spans.filter((s) => s.end > s.start && s.end > at && s.start < end).map((s) => s.i);
}`;

/**
 * Trình xem PDF trong WebView: pdf.js nạp từ Blob URL (không mạng), PDF đến qua window.__chunk()
 * như bộ trích xuất (`features/import/extract/pdf-html.ts`). Trang vẽ dần khi cuộn tới; trang đích
 * vẽ trước, đoạn trích được tìm trong text layer và tô sáng, rồi cuộn tới đó.
 */
export function buildPdfViewerHtml(o: PdfViewerOptions): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4">
<style>
html,body{margin:0;background:${o.background};overflow-x:hidden;}
.page{position:relative;margin:0 auto 8px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);}
.page canvas{display:block;width:100%;height:100%;}
.hl{position:absolute;background:${o.highlight};border-radius:2px;pointer-events:none;}
</style></head><body><div id="pages"></div><script type="module">
const LIB = ${embed(o.libSource)};
const WORKER = ${embed(o.workerSource)};
const TARGET = ${embed(o.page ?? 1)};
const TARGET_TO = ${embed(o.pageTo ?? o.page ?? 1)};
const QUOTE = ${embed(o.quote)};
${MATCH_ITEMS_SOURCE}
const parts = [];
function post(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
function blobUrl(src) { return URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); }
function toBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
let lib, doc, width;
const rendered = new Map();

async function render(n) {
  if (rendered.has(n)) return rendered.get(n);
  const p = (async () => {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const el = document.getElementById('p' + n);
    el.style.height = viewport.height + 'px';
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width * ratio);
    canvas.height = Math.ceil(viewport.height * ratio);
    el.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return { page, viewport, el };
  })();
  rendered.set(n, p);
  return p;
}

/** Tìm đoạn trích trong text layer, tô các mục chữ phủ đoạn. */
async function highlight(n) {
  const { page, viewport, el } = await render(n);
  const items = (await page.getTextContent()).items.filter((it) => typeof it.str === 'string');
  let first = null;
  for (const i of matchItems(items.map((it) => it.str), QUOTE)) {
    const it = items[i];
    const tx = lib.Util.transform(viewport.transform, it.transform);
    const h = Math.hypot(tx[2], tx[3]);
    const box = document.createElement('div');
    box.className = 'hl';
    box.style.left = tx[4] + 'px';
    box.style.top = tx[5] - h + 'px';
    box.style.width = it.width * viewport.scale + 'px';
    box.style.height = h * 1.15 + 'px';
    el.appendChild(box);
    if (!first) first = box;
  }
  return first;
}

async function run() {
  try {
    lib = await import(blobUrl(LIB));
    lib.GlobalWorkerOptions.workerSrc = blobUrl(WORKER);
    doc = await lib.getDocument({ data: toBytes(parts.join('')), isEvalSupported: false }).promise;
    parts.length = 0;
  } catch (e) {
    post({ type: 'error' });
    return;
  }
  width = document.documentElement.clientWidth;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  const guess = (width / first.width) * first.height;
  const box = document.getElementById('pages');
  for (let n = 1; n <= doc.numPages; n++) {
    const el = document.createElement('div');
    el.className = 'page';
    el.id = 'p' + n;
    el.dataset.n = n;
    el.style.width = width + 'px';
    el.style.height = guess + 'px';
    box.appendChild(el);
  }
  const target = Math.min(Math.max(TARGET, 1), doc.numPages);
  const targetTo = Math.min(Math.max(TARGET_TO, target), doc.numPages);
  let mark = null;
  if (QUOTE) {
    for (let n = target; n <= targetTo && !mark; n++) mark = await highlight(n);
  } else {
    await render(target);
  }
  (mark || document.getElementById('p' + target)).scrollIntoView({ block: mark ? 'center' : 'start' });
  post({ type: 'ready', pageCount: doc.numPages, found: !!mark });
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && render(Number(e.target.dataset.n))),
    { rootMargin: '800px 0px' },
  );
  document.querySelectorAll('.page').forEach((el) => io.observe(el));
}
window.__chunk = (s) => { parts.push(s); };
window.__run = () => { run(); };
window.addEventListener('error', () => post({ type: 'error' }));
</script></body></html>`;
}
