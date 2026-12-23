import { lookup as dnsLookup } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import type { Article } from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;
const MIN_CHARS = 200;

const UNREADABLE = 'Không đọc được bài viết từ link này.';

/** Mọi dải địa chỉ không phải Internet công cộng (IANA special-purpose registries). */
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  blocked.addSubnet(net, bits, 'ipv4');

const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const tunnelV6 = new BlockList();
// 6to4, Teredo và tài liệu: có thể bọc địa chỉ nội bộ.
tunnelV6.addSubnet('2002::', 16, 'ipv6');
tunnelV6.addSubnet('2001::', 23, 'ipv6');
tunnelV6.addSubnet('2001:db8::', 32, 'ipv6');

export function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) return !blocked.check(ip, 'ipv4');
  return isIP(ip) === 6 && globalV6.check(ip, 'ipv6') && !tunnelV6.check(ip, 'ipv6');
}

/** Chỉ https, cổng mặc định, không kèm tài khoản, không phải IP nội bộ viết thẳng. */
export function assertPublicUrl(raw: string): URL {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password)
    throw ApiError.badRequest('Link phải bắt đầu bằng https://.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && !isPublicIp(host)) throw ApiError.badRequest(UNREADABLE);
  return url;
}

/**
 * Kiểm IP ngay tại bước nối TCP: tên miền trỏ về mạng nội bộ, hay đổi IP giữa lúc kiểm và lúc nối
 * (DNS rebinding), đều bị chặn vì socket chỉ dùng đúng địa chỉ đã kiểm ở đây.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const first = addresses[0];
    if (!first || addresses.some((a) => !isPublicIp(a.address)))
      return callback(new Error('blocked address'), '', 0);
    if (options.all) return callback(null, addresses);
    callback(null, first.address, first.family);
  });
};

interface Page {
  body: Buffer;
  contentType: string;
  redirect?: string;
}

function get(url: URL, signal: AbortSignal): Promise<Page> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        lookup: publicLookup,
        signal,
        headers: { accept: 'text/html,text/plain', 'user-agent': 'LEARN-importer/1.0' },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({
            body: Buffer.alloc(0),
            contentType: '',
            redirect: res.headers.location,
          });
        }
        if (status !== 200) {
          res.destroy();
          return reject(new Error(`HTTP ${status}`));
        }
        const parts: Buffer[] = [];
        let size = 0;
        res.on('data', (part: Buffer) => {
          size += part.length;
          if (size > MAX_BYTES) return res.destroy(new Error('too large'));
          parts.push(part);
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            resolve({
              body: decode(Buffer.concat(parts), res.headers['content-encoding']),
              contentType: res.headers['content-type'] ?? '',
            });
          } catch (e) {
            reject(e as Error);
          }
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

/** Giải nén có trần, để tệp nén nhỏ không phình ra hàng GB. */
function decode(body: Buffer, encoding: string | undefined): Buffer {
  const limit = { maxOutputLength: MAX_BYTES };
  if (encoding === 'gzip') return gunzipSync(body, limit);
  if (encoding === 'br') return brotliDecompressSync(body, limit);
  if (encoding === 'deflate') return inflateSync(body, limit);
  return body;
}

const BLOCKS = 'h1,h2,h3,h4,h5,h6,p,li,pre,blockquote,tr';

/** Nội dung chính của trang, giữ tiêu đề mục dạng Markdown để bộ cắt đoạn nhận ra. */
export function articleText(html: string): { title: string; text: string } | null {
  const { document } = parseHTML(html);
  const article = new Readability(document as never).parse();
  if (!article?.content) return null;
  const content = parseHTML(`<html><body>${article.content}</body></html>`).document;
  const lines: string[] = [];
  for (const el of content.querySelectorAll(BLOCKS)) {
    // Khối lồng trong khối khác (p trong li) đã nằm trong chữ của khối ngoài.
    if (el.parentElement?.closest(BLOCKS)) continue;
    // Ô bảng đứng liền nhau không có khoảng trắng: "Phát triển bởiCERN".
    const cells = [...el.querySelectorAll('th,td')].map((c) => c.textContent ?? '');
    const raw = cells.length ? cells.join(' ') : (el.textContent ?? '');
    const text = el.tagName === 'PRE' ? raw.trim() : raw.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const level = /^H([1-6])$/.exec(el.tagName)?.[1];
    lines.push(level ? `${'#'.repeat(Number(level))} ${text}` : text);
  }
  const text = lines.join('\n\n') || (article.textContent ?? '').trim();
  return { title: (article.title ?? '').trim(), text };
}

/** Tải một bài viết công khai (spec §4 1.5): https, tối đa 5 MB và 10 giây, chặn mạng nội bộ. */
export async function fetchArticle(raw: string): Promise<Article> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = assertPublicUrl(raw);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const page = await get(url, signal);
      if (page.redirect) {
        url = assertPublicUrl(new URL(page.redirect, url).href);
        continue;
      }
      const charset = /charset=["']?([\w-]+)/i.exec(page.contentType)?.[1] ?? 'utf-8';
      const body = new TextDecoder(charset).decode(page.body);
      const result = /^text\/plain/i.test(page.contentType)
        ? { title: '', text: body.trim() }
        : /^(text\/html|application\/xhtml)/i.test(page.contentType)
          ? articleText(body)
          : null;
      if (!result || result.text.length < MIN_CHARS) throw ApiError.badRequest(UNREADABLE);
      return { title: result.title || url.hostname, text: result.text };
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    // Không trả nguyên nhân thật: tránh biến endpoint thành công cụ dò mạng.
    throw ApiError.badRequest(UNREADABLE);
  }
  throw ApiError.badRequest(UNREADABLE);
}
