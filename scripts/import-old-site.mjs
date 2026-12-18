#!/usr/bin/env node
// Chuyển dữ liệu thô đã thu từ admin web cũ (tonphuc.com) sang định dạng nhập của admin mới (cms_import).
//
//   node scripts/import-old-site.mjs --raw <dir> --out <dir> --cache-dir <dir> [--dry-run] [--offline]
//   node scripts/import-old-site.mjs --raw <dir> --out <dir> --cache-dir <dir> --apply --yes
//
// Mặc định là --dry-run: chỉ đọc file thô, tải ảnh (GET từ https://tonphuc.com) về --cache-dir để kiểm tra,
// rồi ghi các file lô JSON + report.md + report.json + media.json vào --out. Không kết nối Supabase.
// --apply (chỉ viết khung, cần --yes): đăng nhập bằng email trong IMPORT_ADMIN_EMAIL và mật khẩu nhập ẩn từ terminal,
// tải ảnh lên bucket `images` rồi gọi cms_import theo từng lô. Xem docs/admin-implementation.md.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import {pathToFileURL} from 'node:url';
import {load as loadHtml} from 'cheerio';

export const SITE = 'https://tonphuc.com';
export const SITE_HOSTS = new Set(['tonphuc.com', 'www.tonphuc.com']);
export const SUPABASE_REF = 'kegsqaxguruwrlfndyep';
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon'];
// Giống danh sách trong cms_save: các đường dẫn hệ thống không được dùng làm slug.
export const RESERVED_ROUTES = new Set(['/san-pham', '/gioi-thieu', '/lien-he', '/tin-tuc', '/admin', '/robots', '/sitemap']);
const PHONE_PRICE = 903863797; // 0903863797 mất số 0 đầu khi nằm trong ô giá
const ID_NAMESPACE = '6f1c1a52-7b38-4c5e-9d2a-0b7e5c1d4a10';

// ---------------------------------------------------------------- tiện ích chung
export function slugify(value) {
  // Giống slugify trong lib/cms/config.ts.
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
export function cleanText(value) {
  return String(value ?? '')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[\u00a0\s]+/g, ' ')
    .trim();
}
// UUID v5 ổn định: chạy lại cho cùng id cũ ra cùng id mới (cms_save theo id nên chạy lại không nhân đôi).
export function stableId(key) {
  const ns = Buffer.from(ID_NAMESPACE.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1').update(ns).update(String(key)).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const h = hash.subarray(0, 16).toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export function parseRef(value) {
  // "48|GAS LẠNH" -> {id:'48', name:'GAS LẠNH'}; "0|Chọn danh mục" hoặc rỗng -> null
  const text = String(value ?? '');
  const i = text.indexOf('|');
  const id = (i < 0 ? text : text.slice(0, i)).trim();
  if (!id || id === '0') return null;
  return {id, name: i < 0 ? '' : cleanText(text.slice(i + 1))};
}
export function isTestName(name) {
  return /^\s*test(\s+c[ấa]p\s*\d+)?\s*$/i.test(String(name ?? ''));
}
export function normalizeOrigin(raw) {
  // Chỉ chuẩn hóa khoảng trắng và hoa/thường; không dịch, không sửa lỗi chính tả.
  const text = cleanText(raw);
  if (!text) return '';
  if (text === text.toLocaleUpperCase('vi') && text !== text.toLocaleLowerCase('vi'))
    return text
      .toLocaleLowerCase('vi')
      .split(' ')
      .map((w) => (w ? w.charAt(0).toLocaleUpperCase('vi') + w.slice(1) : w))
      .join(' ');
  return text;
}
export function skuFrom(raw) {
  // "CÒN HÀNG"/"HẾT HÀNG" là trạng thái bị nhập nhầm vào ô mã; ký tự đơn lẻ cũng không phải mã.
  const text = cleanText(raw);
  if (text.length < 2 || /^(còn|hết)\s*hàng$/i.test(text)) return '';
  return text;
}
export function priceFrom(raw) {
  // Trả {price, dropped}. gia=0 -> trống; 903863797 (số điện thoại) -> trống.
  const n = Number(String(raw ?? '').replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return {price: null, dropped: ''};
  if (n === PHONE_PRICE || /^(0?9\d{8}|0\d{9})$/.test(String(n))) return {price: null, dropped: `giá ${n} trông như số điện thoại`};
  return {price: n, dropped: ''};
}
export function normalizeSlug(raw, name, fallback = '') {
  const r = String(raw ?? '').trim();
  if (SLUG_RE.test(r)) return {slug: r, changed: false, why: ''};
  if (r) {
    const s = slugify(r);
    if (s) return {slug: s, changed: true, why: 'đường dẫn cũ có ký tự lạ, đã bỏ dấu/ký tự đặc biệt'};
  } else {
    const s = slugify(name);
    if (s) return {slug: s, changed: true, why: 'đường dẫn cũ rỗng, tạo từ tên'};
  }
  return {slug: fallback, changed: true, why: 'đường dẫn và tên đều rỗng, dùng ID cũ'};
}
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
      .join(',')}}`;
  return JSON.stringify(value);
}
export function isSafeLink(href) {
  const h = String(href ?? '').trim();
  return /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[^\s]+)$/i.test(h) || /^\/[^/\s]/.test(h);
}
export function stripLdJsonWrapper(text) {
  // Admin cũ có chỗ dán nguyên thẻ <script type="application/ld+json">…</script> (đôi khi nhiều thẻ) vào ô Schema Json.
  // Bóc thẻ, giữ nguyên chữ JSON; nhiều thẻ thì gộp thành một mảng JSON.
  const source = String(text);
  const blocks = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());
  const rest = source.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').trim();
  if (!blocks.length || rest) return {text: source, unwrapped: false};
  return {text: blocks.length === 1 ? blocks[0] : `[\n${blocks.join(',\n')}\n]`, unwrapped: true};
}
export function jsonObjectError(text) {
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? '' : 'Schema JSON phải là đối tượng hoặc mảng';
  } catch {
    return 'Schema JSON không đúng cú pháp';
  }
}

// ---------------------------------------------------------------- ảnh
export function resolveSiteImage(src) {
  // Đường dẫn ảnh cũ -> URL tuyệt đối trên tonphuc.com, hoặc null nếu không hợp lệ/không phải tonphuc.com.
  let value = String(src ?? '').trim();
  if (!value) return null;
  value = value.replace(/^(\.\.\/)+/, '');
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:/i.test(value)) return null; // javascript:, data:, …
  if (!/^(https?:)?\/\//i.test(value) && /\/$/.test(value)) return null; // chỉ có thư mục, không có file
  try {
    const url = new URL(value.startsWith('//') ? `https:${value}` : value, SITE + '/');
    if (!SITE_HOSTS.has(url.hostname)) return null;
    if (!/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return null;
    url.protocol = 'https:';
    url.hostname = 'tonphuc.com';
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}
export function fallbackImageUrl(url) {
  // /dongdau/600x461/2/upload/x.png là đường dẫn ảnh đóng dấu của web cũ; nếu lỗi, thử ảnh gốc /upload/x.png.
  const m = String(url).match(/^(https:\/\/tonphuc\.com)\/dongdau\/\d+x\d+\/\d+\/(upload\/.+)$/);
  return m ? `${m[1]}/${m[2]}` : null;
}
export function detectImage(buf) {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return {mime: 'image/png', ext: 'png'};
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return {mime: 'image/jpeg', ext: 'jpg'};
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.subarray(0, 6).toString('latin1'))) return {mime: 'image/gif', ext: 'gif'};
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return {mime: 'image/webp', ext: 'webp'};
  if (buf.length >= 4 && buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return {mime: 'image/x-icon', ext: 'ico'};
  return null;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function checkImages(urls, {cacheDir, fetchImpl = fetch, concurrency = 4, delayMs = 120, offline = false} = {}) {
  // Trả Map url -> {status:'ok'|'fail'|'unchecked', file?, mime?, bytes?, sha256?, error?}
  const result = new Map();
  const manifestFile = cacheDir ? path.join(cacheDir, 'index.json') : null;
  let manifest = {};
  if (cacheDir) await fsp.mkdir(cacheDir, {recursive: true});
  if (manifestFile && fs.existsSync(manifestFile)) {
    try {
      manifest = JSON.parse(await fsp.readFile(manifestFile, 'utf8'));
    } catch {
      manifest = {};
    }
  }
  const queue = [...urls];
  let done = 0;
  async function checkOne(url) {
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {}
    if (!SITE_HOSTS.has(host)) return {status: 'fail', error: 'Chỉ tải ảnh từ tonphuc.com'};
    const cached = manifest[url];
    if (cached && cacheDir) {
      const file = path.join(cacheDir, cached.file);
      if (fs.existsSync(file) && fs.statSync(file).size === cached.bytes) return {status: 'ok', ...cached, cached: true};
    }
    if (offline) return {status: 'unchecked'};
    let lastError = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetchImpl(url, {headers: {'user-agent': 'tonphuc-migration/1.0', accept: 'image/*'}, redirect: 'follow', signal: AbortSignal.timeout(30000)});
        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          if (res.status < 500) break;
        } else {
          const declared = Number(res.headers.get('content-length') || 0);
          if (declared > MAX_IMAGE_BYTES) return {status: 'fail', error: `Quá ${MAX_IMAGE_BYTES / 1048576} MB`};
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > MAX_IMAGE_BYTES) return {status: 'fail', error: `Quá ${MAX_IMAGE_BYTES / 1048576} MB`};
          const kind = detectImage(buf);
          if (!kind || !ALLOWED_MIME.includes(kind.mime)) return {status: 'fail', error: `Không phải ảnh PNG/JPG/WebP/GIF/ICO hợp lệ (content-type ${res.headers.get('content-type') || '?'})`};
          const sha256 = createHash('sha256').update(buf).digest('hex');
          const entry = {file: `${createHash('sha1').update(url).digest('hex').slice(0, 20)}.${kind.ext}`, mime: kind.mime, bytes: buf.length, sha256};
          if (cacheDir) {
            await fsp.writeFile(path.join(cacheDir, entry.file), buf);
            manifest[url] = entry;
          }
          return {status: 'ok', ...entry};
        }
      } catch (e) {
        lastError = e?.name === 'TimeoutError' ? 'Hết thời gian chờ' : String(e?.message || e);
      }
      await sleep(400 * (attempt + 1));
    }
    return {status: 'fail', error: lastError || 'Không tải được'};
  }
  // Nghỉ nhẹ giữa các lượt tải để không dồn tải lên máy chủ cũ.
  const paced = Array.from({length: Math.max(1, Math.min(4, concurrency))}, async () => {
    while (queue.length) {
      const url = queue.shift();
      result.set(url, await checkOne(url));
      done++;
      if (cacheDir && done % 25 === 0) await fsp.writeFile(manifestFile, JSON.stringify(manifest, null, 1));
      if (!result.get(url).cached && !offline && delayMs) await sleep(delayMs);
    }
  });
  await Promise.all(paced);
  if (cacheDir && manifestFile) await fsp.writeFile(manifestFile, JSON.stringify(manifest, null, 1));
  return result;
}

// ---------------------------------------------------------------- HTML cũ -> khối nội dung
const SKIP_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'noscript', 'template', 'svg', 'math', 'link', 'meta', 'head', 'title', 'canvas', 'video', 'audio', 'source', 'frame', 'frameset', 'base', 'applet']);
const BLOCK_TAGS = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'figure', 'figcaption', 'blockquote', 'address', 'pre', 'details', 'summary', 'dl', 'dt', 'dd', 'center', 'fieldset']);
// Chỉ ra khối paragraph/heading/image/table (đúng 4 loại trigger cms_validate_record cho phép).
// Danh sách -> mỗi mục một đoạn có tiền tố "• " hoặc "1. ". Liên kết giữ ở trường phụ `links` (khối không có chỗ cho link).
export function htmlToBlocks(html) {
  const $ = loadHtml(String(html ?? ''), null, false);
  const blocks = [];
  const info = {removed: {}, rejectedImages: [], links: 0};
  let buf = {text: '', links: []};
  let mode = 'paragraph';
  let prefix = '';
  const flush = () => {
    const text = cleanText(buf.text);
    if (text) {
      const block = {type: mode, text: prefix ? prefix + text : text};
      const links = buf.links.filter((l) => l.text && isSafeLink(l.href));
      if (links.length) {
        block.links = links;
        info.links += links.length;
      }
      blocks.push(block);
      prefix = '';
    }
    buf = {text: '', links: []};
  };
  const textOf = (nodes) => {
    let out = '';
    for (const n of nodes || []) {
      if (n.type === 'text') out += n.data;
      else if (n.type === 'tag' && !SKIP_TAGS.has(n.name.toLowerCase())) out += (n.name.toLowerCase() === 'br' ? ' ' : '') + textOf(n.children);
    }
    return out;
  };
  const pushImage = (node) => {
    const raw = node.attribs?.src || '';
    const src = resolveSiteImage(raw);
    if (!src) {
      info.rejectedImages.push(raw);
      return;
    }
    blocks.push({type: 'image', src, alt: cleanText(node.attribs?.alt || '')});
  };
  const walkTable = (table) => {
    const rows = [];
    const images = [];
    const visit = (nodes) => {
      for (const n of nodes || []) {
        if (n.type !== 'tag') continue;
        const name = n.name.toLowerCase();
        if (SKIP_TAGS.has(name)) continue;
        if (name === 'tr') {
          const cells = (n.children || []).filter((c) => c.type === 'tag' && ['td', 'th'].includes(c.name.toLowerCase())).map((c) => cleanText(textOf(c.children)));
          if (cells.some(Boolean)) rows.push(cells);
          (n.children || []).forEach((c) => $(c).find('img').each((_, im) => images.push(im)));
        } else if (name !== 'table') visit(n.children);
      }
    };
    visit(table.children);
    if (rows.length) blocks.push({type: 'table', rows});
    images.forEach(pushImage);
  };
  const walk = (nodes) => {
    for (const n of nodes || []) {
      if (n.type === 'text') {
        buf.text += n.data;
        continue;
      }
      if (n.type === 'script' || n.type === 'style') {
        info.removed[n.type] = (info.removed[n.type] || 0) + 1;
        continue;
      }
      if (n.type !== 'tag') continue;
      const name = n.name.toLowerCase();
      if (SKIP_TAGS.has(name)) {
        info.removed[name] = (info.removed[name] || 0) + 1;
        continue;
      }
      if (name === 'br') flush();
      else if (name === 'hr') flush();
      else if (name === 'img') {
        flush();
        pushImage(n);
      } else if (/^h[1-6]$/.test(name)) {
        flush();
        const previous = mode;
        mode = 'heading';
        walk(n.children);
        flush();
        mode = previous;
      } else if (name === 'ul' || name === 'ol') {
        flush();
        let counter = Number.parseInt(n.attribs?.start, 10);
        if (!Number.isFinite(counter)) counter = 1;
        for (const child of n.children || []) {
          if (child.type === 'tag' && child.name.toLowerCase() === 'li') {
            flush();
            prefix = name === 'ol' ? `${counter++}. ` : '• ';
            walk(child.children);
            flush();
            prefix = '';
          } else walk([child]);
        }
        flush();
      } else if (name === 'table') {
        flush();
        walkTable(n);
      } else if (name === 'a') {
        const holder = buf;
        const start = buf.text.length;
        walk(n.children);
        if (buf === holder) {
          const label = cleanText(buf.text.slice(start));
          const href = String(n.attribs?.href || '').trim();
          if (label && isSafeLink(href)) buf.links.push({text: label, href});
        }
      } else if (BLOCK_TAGS.has(name) || name.includes('-')) {
        flush();
        walk(n.children);
        flush();
      } else walk(n.children);
    }
  };
  walk($.root().get(0).children);
  flush();
  return {blocks, ...info};
}
export function blocksToText(blocks) {
  return blocks
    .filter((b) => b.type !== 'image')
    .map((b) => (b.type === 'table' ? b.rows.map((r) => r.join(' | ')).join('\n') : b.text))
    .join('\n');
}

// ---------------------------------------------------------------- cấp slug
export function loadRegistry(root = process.cwd()) {
  // Đường dẫn snapshot bị giữ chỗ trong migration 20261103095224 (cms_routes, record_id null).
  const dir = path.join(root, 'supabase/migrations');
  const set = new Set();
  try {
    for (const name of fs.readdirSync(dir)) {
      const text = fs.readFileSync(path.join(dir, name), 'utf8');
      for (const line of text.split('\n'))
        if (/insert into public\.cms_routes\(path\) values/i.test(line)) for (const m of line.matchAll(/\('(\/[^']*)'\)/g)) set.add(m[1]);
    }
  } catch {}
  return set;
}
export function assignSlugs(items, {taken = new Set(), reserved = new Set(), prefix = '/'} = {}) {
  // items: [{key, desired, visible, changed}] theo thứ tự file. Trả Map key -> {slug, primary, group, renamed}.
  const groups = new Map();
  items.forEach((item) => {
    if (!groups.has(item.desired)) groups.set(item.desired, []);
    groups.get(item.desired).push(item);
  });
  const desiredAll = new Set(items.map((i) => i.desired));
  const used = new Set();
  const out = new Map();
  const blocked = (slug) => taken.has(prefix + slug) || reserved.has(prefix + slug) || used.has(slug) || desiredAll.has(slug);
  // Bước 1: người giữ slug gốc (đang hiện và đứng trước; nếu không ai hiện thì mục đầu tiên).
  for (const [slug, members] of groups) {
    const primary = members.find((m) => m.visible) || members[0];
    if (reserved.has(prefix + slug)) continue; // đường dẫn hệ thống: tất cả đổi tên ở bước 2
    out.set(primary.key, {slug, primary: true, group: slug, renamed: false});
    used.add(slug);
  }
  // Bước 2: các mục còn lại nhận hậu tố -2, -3…
  for (const [slug, members] of groups) {
    let n = 2;
    for (const m of members) {
      if (out.has(m.key)) continue;
      let candidate;
      do candidate = `${slug}-${n++}`;
      while (blocked(candidate));
      used.add(candidate);
      out.set(m.key, {slug: candidate, primary: false, group: slug, renamed: true});
    }
  }
  return out;
}

// ---------------------------------------------------------------- dựng kế hoạch
const val = (v) => (v == null ? '' : String(v));
const put = (data, key, value) => {
  if (value == null) return;
  if (typeof value === 'string' && !value.trim()) return;
  if (Array.isArray(value) && !value.length) return;
  data[key] = value;
};
const seoOf = (f) => {
  const out = {};
  put(out, 'seo_title', val(f.title));
  put(out, 'seo_keywords', val(f.keywords));
  put(out, 'seo_description', val(f.description));
  return out;
};
export function buildPlan(raw, {registry = new Set(), imageStatus = () => 'ok', imageAlias = (u) => u} = {}) {
  const entries = [];
  const skipped = [];
  const images = new Map(); // url -> Set(ref)
  const notes = {removedHtml: {}, rejectedImages: [], droppedImages: [], links: 0, schemaUnwrapped: [], schemaInvalid: [], priceDropped: [], origins: [], skus: [], secondaryDropped: [], tagsDropped: []};
  const noteImage = (url, ref) => {
    if (!images.has(url)) images.set(url, new Set());
    images.get(url).add(ref);
  };
  const imageOk = (url) => imageStatus(url) !== 'fail';
  const useImage = (rawPath, ref) => {
    const resolved = resolveSiteImage(rawPath);
    if (!resolved) return {url: null, failed: false};
    const url = imageAlias(resolved);
    noteImage(url, ref);
    if (!imageOk(url)) {
      notes.droppedImages.push({ref, url, reason: 'không tải được'});
      return {url: null, failed: true, tried: url};
    }
    return {url, failed: false};
  };
  const convert = (html, ref) => {
    const r = htmlToBlocks(html);
    for (const [k, v] of Object.entries(r.removed)) notes.removedHtml[k] = (notes.removedHtml[k] || 0) + v;
    notes.links += r.links;
    r.rejectedImages.forEach((src) => notes.rejectedImages.push({ref, src}));
    const blocks = [];
    for (const b of r.blocks) {
      if (b.type !== 'image') {
        blocks.push(b);
        continue;
      }
      const src = imageAlias(b.src);
      noteImage(src, ref);
      if (imageOk(src)) blocks.push({...b, src});
      else notes.droppedImages.push({ref, url: src, reason: 'ảnh trong nội dung không tải được'});
    }
    return blocks;
  };
  const visible = (f) => f.hienthi === true || f.hienthi === 'true' || f.hienthi === 1 || f.hienthi === '1';
  const num = (v) => {
    const n = Number(String(v ?? '').trim());
    return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : null;
  };
  const make = (rec, meta) => {
    entries.push({rec, meta: {reasons: [], notes: [], ...meta}});
    return entries[entries.length - 1];
  };

  // ---- lọc danh mục thử
  const cat1Raw = [];
  for (const it of raw.cat1 || []) {
    if (isTestName(it.form?.ten) || isTestName(it.title)) skipped.push({kind: 'cat1', id: it.id, name: it.form?.ten ?? it.title, reason: 'Danh mục thử'});
    else cat1Raw.push(it);
  }
  const cat1Ids = new Set(cat1Raw.map((c) => String(c.id)));
  const cat2Raw = [];
  for (const it of raw.cat2 || []) {
    const parent = parseRef(it.form?.id_danhmuc);
    if (isTestName(it.form?.ten) || isTestName(it.title)) skipped.push({kind: 'cat2', id: it.id, name: it.form?.ten ?? it.title, reason: 'Danh mục thử'});
    else if (!parent || !cat1Ids.has(parent.id)) skipped.push({kind: 'cat2', id: it.id, name: it.form?.ten, reason: 'Không có danh mục cấp 1 hợp lệ (cha bị bỏ hoặc không tồn tại)'});
    else cat2Raw.push(it);
  }
  const productRaw = [];
  for (const it of raw.product || []) {
    if (isTestName(it.form?.ten) || isTestName(it.title)) skipped.push({kind: 'product', id: it.id, name: it.form?.ten ?? it.title, reason: 'Mục thử'});
    else productRaw.push(it);
  }
  const articleRaw = [];
  for (const it of raw.article || []) {
    if (isTestName(it.form?.ten) || isTestName(it.title)) skipped.push({kind: 'article', id: it.id, name: it.form?.ten ?? it.title, reason: 'Mục thử'});
    else articleRaw.push(it);
  }
  const tagRaw = [];
  for (const it of raw.tag || []) {
    if (isTestName(it.form?.ten) || isTestName(it.title)) skipped.push({kind: 'tag', id: it.id, name: it.form?.ten ?? it.title, reason: 'Mục thử'});
    else tagRaw.push(it);
  }

  // ---- slug đường dẫn gốc "/slug" dùng chung cho danh mục và sản phẩm
  const routeItems = [];
  const slugInfo = new Map();
  const addRoute = (key, it, nameField, fallback) => {
    const f = it.form || {};
    const n = normalizeSlug(f.tenkhongdau, cleanText(f[nameField]), fallback);
    slugInfo.set(key, {...n, rawSlug: String(f.tenkhongdau ?? '').trim()});
    routeItems.push({key, desired: n.slug, visible: visible(f), changed: n.changed});
  };
  cat1Raw.forEach((it) => addRoute(`cat1:${it.id}`, it, 'ten', `danh-muc-${it.id}`));
  cat2Raw.forEach((it) => addRoute(`cat2:${it.id}`, it, 'ten', `danh-muc-${it.id}`));
  productRaw.forEach((it) => addRoute(`product:${it.id}`, it, 'ten', `san-pham-${it.id}`));
  const routeSlugs = assignSlugs(routeItems, {taken: registry, reserved: RESERVED_ROUTES, prefix: '/'});
  const articleItems = [];
  articleRaw.forEach((it) => {
    const key = `article:${it.id}`;
    const n = normalizeSlug(it.form?.tenkhongdau, cleanText(it.form?.ten), `bai-viet-${it.id}`);
    slugInfo.set(key, {...n, rawSlug: String(it.form?.tenkhongdau ?? '').trim()});
    articleItems.push({key, desired: n.slug, visible: visible(it.form || {}), changed: n.changed});
  });
  const articleSlugs = assignSlugs(articleItems, {prefix: '/bai-viet/'});
  const tagItems = tagRaw.map((it) => {
    const key = `tag:${it.id}`;
    const n = normalizeSlug('', cleanText(it.form?.ten), `tag-${it.id}`);
    slugInfo.set(key, {...n, rawSlug: ''});
    return {key, desired: n.slug, visible: visible(it.form || {}), changed: n.changed};
  });
  const tagSlugs = assignSlugs(tagItems, {prefix: '/tag/'});
  const dupGroups = [];
  const collectDups = (items, map, label) => {
    const byGroup = new Map();
    items.forEach((i) => {
      const a = map.get(i.key);
      if (!byGroup.has(a.group)) byGroup.set(a.group, []);
      byGroup.get(a.group).push({key: i.key, slug: a.slug, primary: a.primary, visible: i.visible});
    });
    for (const [group, members] of byGroup) if (members.length > 1) dupGroups.push({namespace: label, slug: group, members});
  };
  collectDups(routeItems, routeSlugs, 'sản phẩm/danh mục (/slug)');
  collectDups(articleItems, articleSlugs, 'bài viết (/bai-viet/slug)');
  collectDups(tagItems, tagSlugs, 'tag (/tag/slug)');

  const slugFor = (key, map) => {
    const a = map.get(key);
    const info = slugInfo.get(key);
    return {slug: a.slug, primary: a.primary, group: a.group, renamed: a.renamed, changed: info.changed, why: info.why, rawSlug: info.rawSlug};
  };
  // legacy_path chỉ cho mục giữ đúng slug gốc đang chạy được (URL cũ hợp lệ).
  const legacyFor = (s) => (s.primary && !s.changed && s.rawSlug ? `/${s.slug}` : '');
  const slugReasons = (s, want) => {
    const out = [];
    if (!s.primary) out.push(`slug trùng "${s.group}" (đổi thành "${s.slug}")`);
    if (s.changed && want) out.push(`slug cũ không dùng được (${s.why})`);
    return out;
  };
  const statusFrom = (want, blockers, s, {noDraft = false} = {}) => {
    if (!want) return 'hidden';
    if (s && !s.primary) return 'hidden';
    return blockers.length ? 'draft' : noDraft ? 'published' : 'published';
  };

  // ---- danh mục cấp 1
  const cat1ById = new Map();
  for (const it of cat1Raw) {
    const f = it.form || {};
    const key = `cat1:${it.id}`;
    const ref = `danh mục cấp 1 #${it.id}`;
    const s = slugFor(key, routeSlugs);
    const data = {};
    const want = visible(f);
    const blockers = slugReasons(s, want).filter((r) => r.startsWith('slug cũ'));
    const lead = [];
    const excerptBlocks = convert(f.mota, ref);
    lead.push(...excerptBlocks.filter((b) => b.type === 'image'));
    put(data, 'excerpt', blocksToText(excerptBlocks));
    put(data, 'blocks', [...lead, ...convert(f.noidung, ref)]);
    const img = useImage((f._imgs || [])[0], ref);
    put(data, 'image', img.url);
    put(data, 'sort_order', num(f.stt));
    put(data, 'featured', f.noibat === true || f.noibat === 'true' ? true : undefined);
    Object.assign(data, seoOf(f));
    const metaNotes = [];
    if (f.schemajson && String(f.schemajson).trim()) {
      const {text, unwrapped} = stripLdJsonWrapper(f.schemajson);
      const error = jsonObjectError(text);
      if (error) {
        notes.schemaInvalid.push({ref, error});
        metaNotes.push(`Schema JSON gốc không dùng được (${error}); đã bỏ trống, cần xử lý tay`);
      } else {
        data.schema_json = text;
        if (unwrapped) {
          notes.schemaUnwrapped.push(ref);
          metaNotes.push('Schema JSON gốc bọc thẻ script, đã bóc, giữ nguyên JSON');
        }
      }
    }
    const legacy = legacyFor(s);
    if (legacy) data.legacy_path = legacy;
    const title = cleanText(f.ten) || `Danh mục chưa có tên (ID cũ ${it.id})`;
    const entry = make({id: stableId(key), kind: 'product_category', title, slug: s.slug, status: statusFrom(want, blockers, s), data}, {oldKind: 'cat1', oldId: String(it.id), oldUrl: s.rawSlug ? `/${s.rawSlug}` : '', want, slugInfo: s, level: 1, reasons: [...slugReasons(s, want), ...blockers.filter((b) => !b.startsWith('slug cũ'))], notes: metaNotes, parentOld: ''});
    cat1ById.set(String(it.id), entry);
  }
  // ---- danh mục cấp 2
  const cat2ById = new Map();
  for (const it of cat2Raw) {
    const f = it.form || {};
    const key = `cat2:${it.id}`;
    const ref = `danh mục cấp 2 #${it.id}`;
    const s = slugFor(key, routeSlugs);
    const parent = cat1ById.get(parseRef(f.id_danhmuc).id);
    const data = {parent_id: parent.rec.id};
    const want = visible(f);
    const blockers = slugReasons(s, want).filter((r) => r.startsWith('slug cũ'));
    const excerptBlocks = convert(f.mota, ref);
    put(data, 'excerpt', blocksToText(excerptBlocks));
    put(data, 'blocks', [...excerptBlocks.filter((b) => b.type === 'image'), ...convert(f.noidung, ref)]);
    put(data, 'image', useImage((f._imgs || [])[0], ref).url);
    put(data, 'sort_order', num(f.stt));
    put(data, 'featured', f.noibat === true || f.noibat === 'true' ? true : undefined);
    Object.assign(data, seoOf(f));
    const metaNotes = [];
    if (f.schemajson && String(f.schemajson).trim()) {
      const {text, unwrapped} = stripLdJsonWrapper(f.schemajson);
      const error = jsonObjectError(text);
      if (error) {
        notes.schemaInvalid.push({ref, error});
        metaNotes.push(`Schema JSON gốc không dùng được (${error}); đã bỏ trống, cần xử lý tay`);
      } else {
        data.schema_json = text;
        if (unwrapped) {
          notes.schemaUnwrapped.push(ref);
          metaNotes.push('Schema JSON gốc bọc thẻ script, đã bóc, giữ nguyên JSON');
        }
      }
    }
    const legacy = legacyFor(s);
    if (legacy) data.legacy_path = legacy;
    const title = cleanText(f.ten) || `Danh mục chưa có tên (ID cũ ${it.id})`;
    const entry = make({id: stableId(key), kind: 'product_category', title, slug: s.slug, status: statusFrom(want, blockers, s), data}, {oldKind: 'cat2', oldId: String(it.id), oldUrl: s.rawSlug ? `/${s.rawSlug}` : '', want, slugInfo: s, level: 2, reasons: [...slugReasons(s, want), ...blockers.filter((b) => !b.startsWith('slug cũ'))], notes: metaNotes, parentOld: String(parseRef(f.id_danhmuc).id)});
    cat2ById.set(String(it.id), entry);
  }
  // ---- tag
  const tagById = new Map();
  for (const it of tagRaw) {
    const f = it.form || {};
    const key = `tag:${it.id}`;
    const s = slugFor(key, tagSlugs);
    const data = {};
    put(data, 'sort_order', num(f.stt));
    const title = cleanText(f.ten) || `Tag chưa có tên (ID cũ ${it.id})`;
    const entry = make({id: stableId(key), kind: 'tag', title, slug: s.slug, status: visible(f) ? 'published' : 'hidden', data}, {oldKind: 'tag', oldId: String(it.id), oldUrl: '', want: visible(f), slugInfo: s, reasons: s.primary ? [] : [`slug trùng "${s.group}" (đổi thành "${s.slug}")`], notes: ['Slug tag tạo từ tên (web cũ không có link riêng cho tag)']});
    tagById.set(String(it.id), entry);
  }
  // ---- slider
  for (const it of raw.slider || []) {
    const f = it.form || {};
    const ref = `slider #${it.id}`;
    const data = {};
    const img = useImage((f._imgs || [])[0] || it.img, ref);
    put(data, 'image', img.url);
    put(data, 'description', cleanText(f.mota));
    put(data, 'href', String(f.link ?? '').trim());
    put(data, 'sort_order', num(f.stt));
    const want = visible(f);
    const reasons = [];
    if (want && !data.image) reasons.push(img.failed ? 'ảnh slider không tải được' : 'thiếu ảnh');
    const title = cleanText(f.ten) || `Banner chưa có tên (ID cũ ${it.id})`;
    make({id: stableId(`slider:${it.id}`), kind: 'slider', title, slug: `slider-${it.id}`, status: want ? (reasons.length ? 'draft' : 'published') : 'hidden', data}, {oldKind: 'slider', oldId: String(it.id), oldUrl: '', want, reasons, notes: cleanText(f.ten) ? [] : ['Tiêu đề trống ở web cũ; tên quản trị tạm từ ID cũ']});
  }
  // ---- social
  for (const it of raw.social || []) {
    const f = it.form || {};
    const ref = `social #${it.id}`;
    const data = {};
    put(data, 'url', String(f.link ?? '').trim());
    put(data, 'icon', useImage((f._imgs || [])[0], ref).url);
    put(data, 'sort_order', num(f.stt));
    const slug = normalizeSlug(f.tenkhongdau, f.ten, `lien-ket-${it.id}`).slug;
    make({id: stableId(`social:${it.id}`), kind: 'social', title: cleanText(f.ten) || `Liên kết ${it.id}`, slug, status: visible(f) ? 'published' : 'hidden', data}, {oldKind: 'social', oldId: String(it.id), oldUrl: '', want: visible(f), reasons: []});
  }
  // ---- sản phẩm
  for (const it of productRaw) {
    const f = it.form || {};
    const key = `product:${it.id}`;
    const ref = `sản phẩm #${it.id}`;
    const s = slugFor(key, routeSlugs);
    const want = visible(f);
    const blockers = [];
    const noteList = [];
    const data = {};
    const cat1Ref = parseRef(f.id_danhmuc);
    const cat1 = cat1Ref ? cat1ById.get(cat1Ref.id) : null;
    if (!cat1) blockers.push(cat1Ref ? `danh mục cấp 1 "${cat1Ref.name}" không có trong dữ liệu nhập` : 'thiếu danh mục cấp 1 (web cũ để "Chọn danh mục")');
    else {
      data.category_id = cat1.rec.id;
      if (cat1.rec.status !== 'published') blockers.push('danh mục cấp 1 không ở trạng thái xuất bản');
    }
    const cat2Ref = parseRef(f.id_list);
    if (cat2Ref) {
      const cat2 = cat2ById.get(cat2Ref.id);
      if (cat2 && cat1 && cat2.meta.parentOld === cat1Ref.id) data.secondary_category_id = cat2.rec.id;
      else {
        notes.secondaryDropped.push({ref, cat2: `${cat2Ref.id}|${cat2Ref.name}`});
        noteList.push(`Bỏ danh mục cấp 2 "${cat2Ref.name}": không thuộc danh mục cấp 1 đã chọn hoặc không có trong dữ liệu nhập`);
      }
    }
    const sku = skuFrom(f.masp);
    if (cleanText(f.masp)) notes.skus.push({ref, id: String(it.id), raw: f.masp, usedAsSku: !!sku});
    put(data, 'sku', sku);
    const origin = normalizeOrigin(f.nhasanxuat);
    if (cleanText(f.nhasanxuat)) notes.origins.push({ref, id: String(it.id), raw: f.nhasanxuat, normalized: origin});
    put(data, 'origin', origin);
    data.stock_status = 'contact';
    const {price, dropped} = priceFrom(f.gia);
    if (dropped) notes.priceDropped.push({ref, id: String(it.id), raw: String(f.gia), reason: dropped});
    if (price != null) data.price = price;
    const excerptBlocks = convert(f.mota, ref);
    put(data, 'excerpt', blocksToText(excerptBlocks));
    put(data, 'blocks', [...excerptBlocks.filter((b) => b.type === 'image'), ...convert(f.noidung, ref)]);
    put(data, 'functions', convert(f.chucnang, ref));
    put(data, 'origin_content', convert(f.xuatxu, ref));
    put(data, 'packaging', convert(f.quycach, ref));
    const imgs = (f._imgs || []).filter((p) => String(p ?? '').trim());
    const main = useImage(imgs[0] ?? it.img, ref);
    if (main.url) data.image = main.url;
    else blockers.push(main.failed ? 'ảnh chính không tải được' : 'thiếu ảnh chính');
    const gallery = [];
    for (const p of imgs.slice(1)) {
      const g = useImage(p, ref);
      if (g.url && g.url !== data.image && !gallery.includes(g.url)) gallery.push(g.url);
    }
    put(data, 'gallery', gallery);
    const tagIds = [];
    for (const t of f['list_tags[]'] || []) {
      const tr = parseRef(t);
      const tag = tr && tagById.get(tr.id);
      if (tag) tagIds.push(tag.rec.id);
      else notes.tagsDropped.push({ref, tag: String(t)});
    }
    put(data, 'tag_ids', tagIds);
    put(data, 'sort_order', num(f.stt));
    put(data, 'featured', f.noibat === true || f.noibat === 'true' ? true : undefined);
    Object.assign(data, seoOf(f));
    const legacy = legacyFor(s);
    if (legacy) data.legacy_path = legacy;
    let title = cleanText(f.ten);
    if (!title) {
      title = `Sản phẩm chưa có tên (ID cũ ${it.id})`;
      blockers.push('thiếu tên sản phẩm (web cũ để trống tên và đường dẫn)');
    }
    const slugBlockers = slugReasons(s, want).filter((r) => r.startsWith('slug cũ'));
    const all = [...blockers, ...slugBlockers];
    make({id: stableId(key), kind: 'product', title, slug: s.slug, status: statusFrom(want, all, s), data}, {oldKind: 'product', oldId: String(it.id), oldUrl: s.rawSlug ? `/${s.rawSlug}` : '', want, slugInfo: s, reasons: [...(!s.primary ? slugReasons(s, want) : []), ...all], notes: noteList});
  }
  // ---- bài viết
  const articleEntries = [];
  for (const it of articleRaw) {
    const f = it.form || {};
    const key = `article:${it.id}`;
    const ref = `bài viết #${it.id}`;
    const s = slugFor(key, articleSlugs);
    const want = visible(f);
    const blockers = [];
    const data = {};
    const excerptBlocks = convert(f.mota, ref);
    put(data, 'excerpt', blocksToText(excerptBlocks));
    put(data, 'blocks', [...excerptBlocks.filter((b) => b.type === 'image'), ...convert(f.noidung, ref)]);
    const img = useImage((f._imgs || [])[0] ?? it.img, ref);
    if (img.url) data.image = img.url;
    else blockers.push(img.failed ? 'ảnh bìa không tải được' : 'thiếu ảnh bìa');
    put(data, 'sort_order', num(f.stt));
    put(data, 'featured', f.noibat === true || f.noibat === 'true' ? true : undefined);
    Object.assign(data, seoOf(f));
    let title = cleanText(f.ten);
    if (!title) {
      title = `Bài viết chưa có tên (ID cũ ${it.id})`;
      blockers.push('thiếu tiêu đề');
    }
    const slugBlockers = slugReasons(s, want).filter((r) => r.startsWith('slug cũ'));
    const all = [...blockers, ...slugBlockers];
    const entry = make({id: stableId(key), kind: 'article', title, slug: s.slug, status: statusFrom(want, all, s), data}, {oldKind: 'article', oldId: String(it.id), oldUrl: s.rawSlug ? `/${s.rawSlug}` : '', want, slugInfo: s, reasons: [...(!s.primary ? slugReasons(s, want) : []), ...all], notes: ['Không có ngày đăng/tác giả/chuyên mục trong dữ liệu thô: để trống']});
    articleEntries.push(entry);
  }
  // ---- chuyển hướng /slug -> /bai-viet/slug cho bài đã xuất bản, giữ URL cũ
  const productRoutes = new Set(entries.filter((e) => ['product', 'product_category'].includes(e.rec.kind)).map((e) => `/${e.rec.slug}`));
  const redirectSkipped = [];
  for (const e of articleEntries) {
    const s = e.meta.slugInfo;
    if (!e.meta.oldUrl) continue;
    if (e.rec.status !== 'published' || !s.primary || s.changed) {
      redirectSkipped.push({id: e.meta.oldId, slug: e.rec.slug, reason: e.rec.status !== 'published' ? `bài ở trạng thái ${e.rec.status}, chưa tạo redirect` : 'slug đã đổi, URL cũ không còn hợp lệ'});
      continue;
    }
    if (productRoutes.has(`/${e.rec.slug}`) || RESERVED_ROUTES.has(`/${e.rec.slug}`)) {
      redirectSkipped.push({id: e.meta.oldId, slug: e.rec.slug, reason: 'đường dẫn /slug trùng sản phẩm/danh mục/trang hệ thống, không tạo redirect để khỏi che nội dung khác'});
      continue;
    }
    const redirect = make({id: stableId(`redirect:article:${e.meta.oldId}`), kind: 'redirect', title: `Chuyển hướng bài viết cũ /${e.rec.slug}`, slug: `bai-viet-cu-${e.rec.slug}`, status: 'published', data: {from: `/${e.rec.slug}`, to: `/bai-viet/${e.rec.slug}`}}, {oldKind: 'redirect', oldId: e.meta.oldId, oldUrl: `/${e.rec.slug}`, want: true, reasons: [], notes: []});
    redirect.meta.forArticle = e.meta.oldId;
  }
  return {entries, skipped, images, notes, dupGroups, redirectSkipped, slugInfo};
}

// ---------------------------------------------------------------- kiểm tra giống cms_save + trigger
const URL_FIELDS = ['url', 'href', 'maps_url', 'website', 'image', 'favicon'];
const URL_RE = /^(https?:\/\/|\/[^/]|tel:|mailto:)/;
const BLOCK_FIELDS = ['blocks', 'functions', 'origin_content', 'packaging', 'footer_links'];
export function validateRecord(rec, ctx) {
  const errors = [];
  const d = rec.data || {};
  if (!['product', 'product_category', 'tag', 'article', 'article_category', 'page', 'company', 'social', 'slider', 'slider_settings', 'system_image', 'seo', 'redirect'].includes(rec.kind)) errors.push('Loại nội dung không hợp lệ');
  if (!['draft', 'published', 'hidden'].includes(rec.status)) errors.push('Trạng thái không hợp lệ');
  if (!String(rec.title || '').trim()) errors.push('Nhập tiêu đề');
  if (!SLUG_RE.test(String(rec.slug || ''))) errors.push('Slug chỉ gồm chữ thường không dấu, số và dấu gạch nối');
  if (d.schema_json) {
    const e = jsonObjectError(String(d.schema_json));
    if (e) errors.push(e);
  }
  if (d.price != null && d.price !== '' && Number(d.price) < 0) errors.push('Giá không được âm');
  if (d.stock_status && !['contact', 'available', 'unavailable'].includes(d.stock_status)) errors.push('Trạng thái kho không hợp lệ');
  for (const key of URL_FIELDS) if (d[key] && !URL_RE.test(String(d[key]))) errors.push(`Link không hợp lệ: ${key}`);
  for (const key of BLOCK_FIELDS)
    if (key in d) {
      if (!Array.isArray(d[key])) errors.push('Nội dung khối cần là mảng');
      else
        for (const b of d[key]) {
          if (!b || !['paragraph', 'heading', 'image', 'table'].includes(b.type)) errors.push('Loại khối không hợp lệ');
          else if (b.type === 'image' && b.src && !/^(https?:\/\/|\/[^/])/.test(b.src)) errors.push('URL ảnh không hợp lệ');
          else if (b.type === 'table' && !(Array.isArray(b.rows) && b.rows.every(Array.isArray))) errors.push('Bảng không hợp lệ');
          else if (['paragraph', 'heading'].includes(b.type) && typeof b.text !== 'string') errors.push('Khối chữ thiếu text');
        }
    }
  if (Array.isArray(d.gallery)) for (const g of d.gallery) if (!URL_RE.test(String(g))) errors.push('Link ảnh phụ không hợp lệ');
  const prior = (id) => ctx.seen.get(id);
  if (rec.kind === 'product_category' && d.parent_id) {
    const parent = prior(d.parent_id);
    if (!parent || parent.kind !== 'product_category' || parent.data.parent_id || parent.id === rec.id) errors.push('Danh mục tối đa hai cấp, không được tạo vòng lặp (cha chưa được nhập trước hoặc không hợp lệ)');
  }
  let cat = null;
  if (['product', 'article'].includes(rec.kind) && d.category_id) {
    cat = prior(d.category_id);
    if (!cat || cat.kind !== (rec.kind === 'product' ? 'product_category' : 'article_category') || (rec.kind === 'product' && cat.data.parent_id)) errors.push('Danh mục không hợp lệ');
  }
  if (rec.kind === 'product' && d.secondary_category_id) {
    const second = prior(d.secondary_category_id);
    if (!second || second.kind !== 'product_category' || second.data.parent_id !== d.category_id) errors.push('Danh mục cấp 2 phải thuộc cấp 1 đã chọn');
  }
  if (rec.kind === 'product' && Array.isArray(d.tag_ids)) for (const t of d.tag_ids) if (prior(t)?.kind !== 'tag') errors.push('Tag không hợp lệ');
  if (rec.status === 'published' && ['product', 'article', 'slider'].includes(rec.kind)) {
    if (!d.image) errors.push('Cần có ảnh chính trước khi xuất bản');
    if (rec.kind === 'product' && (!cat || cat.status !== 'published')) errors.push('Cần danh mục cấp 1 đang hiển thị');
  }
  if (rec.kind === 'redirect') {
    const ok = (p) => typeof p === 'string' && /^\/[a-zA-Z0-9/_-]*$/.test(p) && !p.startsWith('/admin');
    if (!ok(d.from) || !ok(d.to) || d.from === d.to) errors.push('Chuyển hướng phải là đường dẫn nội bộ hợp lệ, không trỏ vào admin');
    for (const other of ctx.redirects) if (other.from === d.from || other.to === d.from || other.from === d.to) errors.push('URL trùng hoặc tạo chuỗi/vòng chuyển hướng');
    ctx.redirects.push({from: d.from, to: d.to});
  }
  const unique = `${rec.kind}:${rec.slug}`;
  if (ctx.slugs.has(unique)) errors.push(`Trùng slug trong cùng loại (${unique})`);
  ctx.slugs.add(unique);
  if (['product', 'product_category', 'article', 'tag'].includes(rec.kind)) {
    const route = rec.kind === 'article' ? `/bai-viet/${rec.slug}` : rec.kind === 'tag' ? `/tag/${rec.slug}` : `/${rec.slug}`;
    if (RESERVED_ROUTES.has(route)) errors.push('URL dành riêng cho hệ thống');
    if (ctx.registry.has(route) && d.legacy_path !== route) errors.push(`URL đã được giữ chỗ bởi nội dung snapshot (${route}) và thiếu legacy_path`);
    if (ctx.routes.has(route) && ctx.routes.get(route) !== rec.id) errors.push(`URL đã được dùng bởi nội dung khác (${route})`);
    ctx.routes.set(route, rec.id);
  }
  ctx.seen.set(rec.id, rec);
  return errors;
}
export function validatePlan(batches, registry = new Set()) {
  const ctx = {seen: new Map(), slugs: new Set(), routes: new Map(), redirects: [], registry};
  const errors = [];
  for (const batch of batches) {
    if (batch.records.length > 500) errors.push({batch: batch.name, error: 'Lô quá 500 mục'});
    for (const rec of batch.records) for (const error of validateRecord(rec, ctx)) errors.push({batch: batch.name, id: rec.id, kind: rec.kind, title: rec.title, error});
  }
  return errors;
}

// ---------------------------------------------------------------- lô và báo cáo
export function makeBatches(entries, size = 50) {
  size = Math.max(1, Math.min(500, size));
  const groups = [
    ['categories-level1', (e) => e.rec.kind === 'product_category' && !e.rec.data.parent_id],
    ['categories-level2', (e) => e.rec.kind === 'product_category' && !!e.rec.data.parent_id],
    ['tags', (e) => e.rec.kind === 'tag'],
    ['slider-social', (e) => ['slider', 'social'].includes(e.rec.kind)],
    ['products', (e) => e.rec.kind === 'product'],
    ['articles', (e) => e.rec.kind === 'article'],
    ['redirects', (e) => e.rec.kind === 'redirect'],
  ];
  const batches = [];
  for (const [label, test] of groups) {
    const items = entries.filter(test).map((e) => e.rec);
    for (let i = 0; i < items.length; i += size) {
      const part = Math.floor(i / size) + 1;
      const parts = Math.ceil(items.length / size);
      batches.push({name: `batch-${String(batches.length + 1).padStart(2, '0')}-${label}${parts > 1 ? `-${String(part).padStart(2, '0')}` : ''}`, label, records: items.slice(i, i + size)});
    }
  }
  return batches;
}
export function summarize(entries) {
  const counts = {};
  for (const {rec} of entries) {
    counts[rec.kind] ||= {total: 0};
    counts[rec.kind][rec.status] = (counts[rec.kind][rec.status] || 0) + 1;
    counts[rec.kind].total++;
  }
  return counts;
}
export function urlMap(entries) {
  return entries
    .filter((e) => e.rec.kind !== 'redirect')
    .map(({rec, meta}) => {
      const next = rec.kind === 'article' ? `/bai-viet/${rec.slug}` : rec.kind === 'tag' ? `/tag/${rec.slug}` : ['product', 'product_category'].includes(rec.kind) ? `/${rec.slug}` : '';
      const redirect = rec.kind === 'article' && rec.status === 'published' && meta.oldUrl && next ? 'có (301 từ URL cũ)' : '';
      return {kind: rec.kind, oldKind: meta.oldKind, oldId: meta.oldId, oldUrl: meta.oldUrl || '', newUrl: next, status: rec.status, keptSlug: !!meta.oldUrl && meta.oldUrl === `/${rec.slug}`, redirect, legacyPath: rec.data.legacy_path || ''};
    });
}
export function buildReport(plan, batches, media, errors) {
  const {entries} = plan;
  const counts = summarize(entries);
  const mediaList = [...media.entries()].filter(([url]) => plan.images.has(url) || (plan.aliases || new Map()).has(url)).map(([url, m]) => ({url, ...m, refs: [...(plan.images.get(url) || [])]}));
  const aliases = plan.aliases || new Map();
  const used = new Set(plan.images.keys());
  const failed = mediaList.filter((m) => m.status === 'fail' && !aliases.has(m.url) && used.has(m.url));
  const nonDraftReasons = entries.filter((e) => e.rec.status === 'draft').map((e) => ({kind: e.rec.kind, oldId: e.meta.oldId, title: e.rec.title, slug: e.rec.slug, reasons: e.meta.reasons}));
  const hiddenDup = entries.filter((e) => e.meta.slugInfo && !e.meta.slugInfo.primary).map((e) => ({kind: e.rec.kind, oldId: e.meta.oldId, title: e.rec.title, status: e.rec.status, oldSlug: e.meta.slugInfo.rawSlug, newSlug: e.rec.slug, group: e.meta.slugInfo.group}));
  const slugChanged = entries.filter((e) => e.meta.slugInfo && e.meta.slugInfo.changed && e.rec.kind !== 'tag').map((e) => ({kind: e.rec.kind, oldId: e.meta.oldId, title: e.rec.title, status: e.rec.status, oldSlug: e.meta.slugInfo.rawSlug, newSlug: e.rec.slug, why: e.meta.slugInfo.why}));
  const emptyTitles = entries.filter((e) => /chưa có tên/.test(e.rec.title)).map((e) => ({kind: e.rec.kind, oldId: e.meta.oldId, title: e.rec.title}));
  return {
    generatedAt: new Date().toISOString(),
    counts,
    totalRecords: entries.length,
    batches: batches.map((b) => ({name: b.name, records: b.records.length})),
    drafts: nonDraftReasons,
    duplicateGroups: plan.dupGroups.map((g) => ({namespace: g.namespace, slug: g.slug, members: g.members.map((m) => ({key: m.key, newSlug: m.slug, primary: m.primary, visible: m.visible}))})),
    renamedBySuffix: hiddenDup,
    slugChanged,
    emptyTitles,
    priceDropped: plan.notes.priceDropped,
    skus: plan.notes.skus,
    origins: plan.notes.origins,
    secondaryDropped: plan.notes.secondaryDropped,
    tagsDropped: plan.notes.tagsDropped,
    skipped: plan.skipped,
    schemaUnwrapped: plan.notes.schemaUnwrapped,
    schemaInvalid: plan.notes.schemaInvalid,
    removedHtml: plan.notes.removedHtml,
    contentLinksKept: plan.notes.links,
    imagesRejectedByHost: plan.notes.rejectedImages,
    imagesDropped: plan.notes.droppedImages,
    imagesRecovered: [...aliases].map(([from, to]) => ({from, to})),
    images: {unique: mediaList.filter((m) => plan.images.has(m.url)).length, ok: mediaList.filter((m) => m.status === 'ok' && plan.images.has(m.url)).length, unchecked: mediaList.filter((m) => m.status === 'unchecked').length, failed: failed.map((m) => ({url: m.url, error: m.error, refs: m.refs}))},
    redirectsSkipped: plan.redirectSkipped,
    validationErrors: errors,
    urlMap: urlMap(entries),
  };
}
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
export function reportMarkdown(r) {
  const L = [];
  const table = (head, rows) => {
    L.push(`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`);
    rows.forEach((row) => L.push(`| ${row.map(esc).join(' | ')} |`));
    L.push('');
  };
  L.push('# Báo cáo chuyển dữ liệu web cũ → admin mới', '', `Tạo lúc ${r.generatedAt}. Đây là báo cáo dry-run: chưa ghi gì vào database/Storage.`, '');
  L.push('## 1. Số lượng theo loại và trạng thái', '');
  table(['Loại', 'Tổng', 'Xuất bản', 'Ẩn', 'Nháp'], Object.entries(r.counts).map(([k, v]) => [k, v.total, v.published || 0, v.hidden || 0, v.draft || 0]));
  L.push(`Tổng ${r.totalRecords} bản ghi trong ${r.batches.length} lô.`, '');
  table(['Lô', 'Số mục'], r.batches.map((b) => [b.name, b.records]));
  L.push(`## 2. Mục để nháp (${r.drafts.length}) và lý do`, '');
  table(['Loại', 'ID cũ', 'Tiêu đề', 'Slug mới', 'Lý do'], r.drafts.map((d) => [d.kind, d.oldId, d.title, d.slug, d.reasons.join('; ')]));
  L.push(`## 3. Nhóm slug trùng (${r.duplicateGroups.length} nhóm)`, '', 'Mục đang hiện và đứng trước giữ slug gốc + legacy_path; các mục còn lại nhận hậu tố, ở trạng thái ẩn, không có legacy_path.', '');
  table(['Phạm vi', 'Slug gốc', 'Thành viên (ID cũ → slug mới, ✓ = giữ slug gốc)'], r.duplicateGroups.map((g) => [g.namespace, g.slug, g.members.map((m) => `${m.key.split(':')[1]}${m.visible ? '' : '(ẩn)'} → ${m.newSlug}${m.primary ? ' ✓' : ''}`).join('; ')]));
  L.push(`## 4. Slug phải đổi do ký tự lạ/rỗng (${r.slugChanged.length})`, '', 'Slug của 9 tag được tạo từ tên (web cũ không có đường dẫn tag), không liệt kê ở đây.', '');
  table(['Loại', 'ID cũ', 'Tiêu đề', 'Trạng thái', 'Slug cũ', 'Slug mới', 'Lý do'], r.slugChanged.map((s) => [s.kind, s.oldId, s.title, s.status, s.oldSlug, s.newSlug, s.why]));
  if (r.emptyTitles.length) {
    L.push('Mục không có tên ở web cũ (dùng tên quản trị tạm, cần bổ sung):', '');
    table(['Loại', 'ID cũ', 'Tên tạm'], r.emptyTitles.map((s) => [s.kind, s.oldId, s.title]));
  }
  L.push(`## 5. Giá bị bỏ (${r.priceDropped.length} mục có giá ≠ 0)`, '', 'Mọi sản phẩm đều để trống giá và đặt trạng thái kho "Liên hệ". Các sản phẩm còn lại có gia=0.', '');
  table(['Sản phẩm', 'ID cũ', 'Giá gốc', 'Lý do'], r.priceDropped.map((p) => [p.ref, p.id, p.raw, p.reason]));
  L.push(`## 6. Giá trị gốc ô "Mã sản phẩm" (${r.skus.length} mục khác rỗng)`, '', 'Admin mới có trường SKU và trạng thái kho riêng. Giá trị kiểu "CÒN HÀNG/HẾT HÀNG" và ký tự đơn lẻ không được dùng làm SKU và không được nhét vào nội dung.', '');
  table(['ID cũ', 'Giá trị gốc', 'Dùng làm SKU?'], r.skus.map((s) => [s.id, s.raw, s.usedAsSku ? 'có' : 'không']));
  L.push(`## 7. Giá trị gốc ô "Nhà sản xuất" → trường Xuất xứ (${r.origins.length} mục khác rỗng)`, '');
  table(['ID cũ', 'Giá trị gốc', 'Sau chuẩn hóa'], r.origins.map((s) => [s.id, JSON.stringify(s.raw), s.normalized]));
  L.push(`## 8. Mục bị bỏ qua (${r.skipped.length})`, '');
  table(['Loại', 'ID cũ', 'Tên', 'Lý do'], r.skipped.map((s) => [s.kind, s.id, s.name, s.reason]));
  L.push('## 9. Ảnh', '', `Ảnh duy nhất: ${r.images.unique}; tải/kiểm tra đạt: ${r.images.ok}; chưa kiểm tra (offline): ${r.images.unchecked}; lỗi: ${r.images.failed.length}.`, '');
  table(['URL', 'Lỗi', 'Dùng ở'], r.images.failed.map((f) => [f.url, f.error, f.refs.join(', ')]));
  L.push(`Ảnh lỗi nhưng đã thay bằng ảnh gốc /upload/ (đường dẫn /dongdau/ trả lỗi): ${r.imagesRecovered.length}.`, '');
  table(['Ảnh lỗi', 'Thay bằng'], r.imagesRecovered.map((x) => [x.from, x.to]));
  L.push(`Ảnh trong nội dung bị bỏ vì không phải tonphuc.com hoặc đường dẫn không hợp lệ: ${r.imagesRejectedByHost.length}.`, '');
  table(['Dùng ở', 'src gốc'], r.imagesRejectedByHost.map((x) => [x.ref, x.src]));
  L.push(`Ảnh bị bỏ khỏi bản ghi vì không tải được: ${r.imagesDropped.length}.`, '');
  table(['Dùng ở', 'URL', 'Lý do'], r.imagesDropped.map((x) => [x.ref, x.url, x.reason]));
  L.push('## 10. Nội dung HTML cũ', '', `- Phần tử bị loại (script/iframe/form…): ${JSON.stringify(r.removedHtml)}.`, `- Liên kết trong nội dung được giữ ở trường phụ \`links\` của từng khối (khối chữ không hiển thị link): ${r.contentLinksKept}.`, `- Schema JSON bọc thẻ script đã được bóc: ${r.schemaUnwrapped.join(', ') || 'không'}.`, `- Schema JSON không dùng được (bỏ trống, cần xử lý tay): ${r.schemaInvalid.map((s) => `${s.ref} (${s.error})`).join(', ') || 'không'}.`, '');
  L.push(`- Danh mục cấp 2 bị bỏ khỏi sản phẩm: ${r.secondaryDropped.length}; tag không tồn tại: ${r.tagsDropped.length}.`, '');
  L.push(`## 11. Redirect bài viết`, '', `Bài đã xuất bản có URL cũ \`/slug\` được tạo bản ghi redirect → \`/bai-viet/slug\`. Không tạo (${r.redirectsSkipped.length}):`, '');
  table(['ID cũ', 'Slug', 'Lý do'], r.redirectsSkipped.map((x) => [x.id, x.slug, x.reason]));
  L.push(`## 12. Lỗi kiểm tra trước nhập (${r.validationErrors.length})`, '');
  table(['Lô', 'Loại', 'Tiêu đề', 'Lỗi'], r.validationErrors.map((x) => [x.batch, x.kind || '', x.title || '', x.error]));
  L.push('## 13. Bảng đối chiếu URL cũ → URL mới', '');
  table(['Loại', 'ID cũ', 'URL cũ', 'URL mới', 'Trạng thái', 'Giữ slug', 'Redirect'], r.urlMap.map((u) => [u.oldKind, u.oldId, u.oldUrl || '(không có/không dùng được)', u.newUrl || '—', u.status, u.keptSlug ? 'có' : 'không', u.redirect]));
  return L.join('\n');
}

// ---------------------------------------------------------------- --apply (chỉ khung, không chạy trong test/dry-run)
export function replaceUrls(value, map) {
  if (typeof value === 'string') return map.has(value) ? map.get(value) : value;
  if (Array.isArray(value)) return value.map((v) => replaceUrls(v, map));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceUrls(v, map)]));
  return value;
}
export async function askHidden(question) {
  if (!process.stdin.isTTY) throw new Error('Cần chạy trong terminal tương tác để nhập mật khẩu ẩn. Không nhận mật khẩu qua tham số, file hoặc biến môi trường.');
  const rl = readline.createInterface({input: process.stdin, output: process.stdout, terminal: true});
  process.stdout.write(question);
  rl._writeToOutput = () => {};
  const answer = await new Promise((resolve) => rl.question('', resolve));
  rl.close();
  process.stdout.write('\n');
  return answer;
}
export async function uploadMedia(client, mediaEntries, cacheDir, log = console.log) {
  // Giống uploadImage trong components/admin/MediaLibrary.tsx: path cms/<uuid>.<ext> + RPC cms_media_register.
  // uuid lấy ổn định từ URL gốc để chạy lại không upload trùng.
  const map = new Map();
  const {data: existing, error} = await client.from('cms_media').select('path,url');
  if (error) throw new Error(`Không đọc được cms_media: ${error.message}`);
  const byPath = new Map((existing || []).map((m) => [m.path, m.url]));
  let uploaded = 0;
  let reused = 0;
  for (const [url, m] of mediaEntries) {
    const pathName = `cms/${stableId(`image:${url}`)}.${m.file.split('.').pop()}`;
    if (byPath.has(pathName)) {
      map.set(url, byPath.get(pathName));
      reused++;
      continue;
    }
    const bytes = await fsp.readFile(path.join(cacheDir, m.file));
    const up = await client.storage.from('images').upload(pathName, bytes, {contentType: m.mime, upsert: false});
    if (up.error && !/exists|Duplicate/i.test(up.error.message)) throw new Error(`Upload ${url}: ${up.error.message}`);
    const publicUrl = client.storage.from('images').getPublicUrl(pathName).data.publicUrl;
    const reg = await client.rpc('cms_media_register', {payload: {path: pathName, url: publicUrl, filename: decodeURIComponent(new URL(url).pathname.split('/').pop() || m.file), mime_type: m.mime, bytes: m.bytes}});
    if (reg.error) throw new Error(`Đăng ký ảnh ${pathName}: ${reg.error.message}`);
    map.set(url, publicUrl);
    uploaded++;
  }
  log(`Ảnh: tải lên ${uploaded}, dùng lại ${reused}.`);
  return map;
}
export async function applyBatches(client, batches, imageMap, log = console.log) {
  let total = 0;
  for (const batch of batches) {
    const records = batch.records.map((r) => replaceUrls(r, imageMap));
    const ids = records.map((r) => r.id);
    const {data: existing, error} = await client.from('cms_records').select('id,kind,slug,title,status,data,version,deleted_at').in('id', ids);
    if (error) throw new Error(`${batch.name}: không đọc được bản ghi hiện có: ${error.message}`);
    const byId = new Map((existing || []).map((r) => [r.id, r]));
    const {data: sameSlug, error: slugError} = await client.from('cms_records').select('id,kind,slug').in('slug', records.map((r) => r.slug));
    if (slugError) throw new Error(`${batch.name}: không đọc được slug hiện có: ${slugError.message}`);
    for (const r of records) {
      const clash = (sameSlug || []).find((x) => x.kind === r.kind && x.slug === r.slug && x.id !== r.id);
      if (clash) throw new Error(`${batch.name}: slug "${r.slug}" (${r.kind}) đã thuộc bản ghi khác ${clash.id}; dừng để không ghi đè.`);
      const old = byId.get(r.id);
      if (old?.deleted_at) throw new Error(`${batch.name}: bản ghi ${r.id} đang nằm trong thùng rác; dừng để người dùng quyết định.`);
    }
    const send = [];
    let unchanged = 0;
    records.forEach((r, i) => {
      const old = byId.get(r.id);
      if (old && stableStringify({title: old.title, slug: old.slug, status: old.status, data: old.data}) === stableStringify({title: r.title, slug: r.slug, status: r.status, data: r.data})) unchanged++;
      else send.push({...r, ...(old ? {version: old.version} : {}), _line: i + 1});
    });
    if (send.length) {
      const {data, error: rpcError} = await client.rpc('cms_import', {items: send});
      if (rpcError) throw new Error(`${batch.name}: ${rpcError.message}`);
      total += Number(data) || 0;
    }
    log(`${batch.name}: ${records.length} mục, ghi ${send.length}, giữ nguyên ${unchanged}.`);
  }
  return total;
}
async function runApply(plan, batches, media, opts) {
  if (!opts.yes) throw new Error('Thiếu cờ --yes. --apply ghi vào database/Storage thật nên cần xác nhận rõ.');
  if (opts.envFile && fs.existsSync(opts.envFile)) process.loadEnvFile(opts.envFile);
  const email = process.env.IMPORT_ADMIN_EMAIL;
  if (!email) throw new Error('Thiếu biến môi trường IMPORT_ADMIN_EMAIL (email tài khoản admin). Mật khẩu sẽ được hỏi ẩn trong terminal.');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc khóa publishable trong .env.local.');
  if (!new URL(url).hostname.startsWith(`${SUPABASE_REF}.`)) throw new Error(`Chỉ được nhập vào project TonPhucWeb (${SUPABASE_REF}).`);
  const {createClient} = await import('@supabase/supabase-js');
  const client = createClient(url, key, {auth: {persistSession: false}});
  const password = await askHidden(`Mật khẩu của ${email}: `);
  const {data, error} = await client.auth.signInWithPassword({email, password});
  if (error) throw new Error(`Đăng nhập thất bại: ${error.message}`);
  if (data.user?.app_metadata?.role !== 'admin') throw new Error('Tài khoản không có app_metadata.role=admin.');
  const needed = new Map([...media.entries()].filter(([, m]) => m.status === 'ok'));
  const imageMap = await uploadMedia(client, needed, opts.cacheDir);
  const total = await applyBatches(client, batches, imageMap);
  console.log(`Hoàn tất: cms_import ghi ${total} mục.`);
}

// ---------------------------------------------------------------- chương trình chính
export function parseArgs(argv) {
  const opts = {apply: false, yes: false, offline: false, batchSize: 50, concurrency: 4, envFile: path.join(process.cwd(), '.env.local')};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--raw') opts.raw = next();
    else if (a === '--out') opts.out = next();
    else if (a === '--cache-dir') opts.cacheDir = next();
    else if (a === '--apply') opts.apply = true;
    else if (a === '--dry-run') opts.apply = false;
    else if (a === '--yes') opts.yes = true;
    else if (a === '--offline') opts.offline = true;
    else if (a === '--batch-size') opts.batchSize = Number(next());
    else if (a === '--concurrency') opts.concurrency = Number(next());
    else if (a === '--env-file') opts.envFile = next();
    else throw new Error(`Tham số không hỗ trợ: ${a}`);
  }
  return opts;
}
export async function loadRaw(dir) {
  const raw = {};
  for (const name of ['product', 'cat1', 'cat2', 'article', 'tag', 'slider', 'social']) {
    const file = path.join(dir, `${name}.json`);
    raw[name] = fs.existsSync(file) ? JSON.parse(await fsp.readFile(file, 'utf8')) : [];
  }
  return raw;
}
export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.apply && !opts.yes) throw new Error('Thiếu cờ --yes. --apply ghi vào database/Storage thật nên cần xác nhận rõ.');
  if (!opts.raw || !opts.out || !opts.cacheDir) throw new Error('Cần --raw <thư mục dữ liệu thô> --out <thư mục kết quả> --cache-dir <thư mục cache ảnh>');
  const raw = await loadRaw(opts.raw);
  const registry = loadRegistry();
  const first = buildPlan(raw, {registry});
  const urls = [...first.images.keys()];
  console.log(`Ảnh duy nhất cần kiểm tra: ${urls.length}${opts.offline ? ' (offline: chỉ dùng cache)' : ''}`);
  const media = await checkImages(urls, {cacheDir: opts.cacheDir, concurrency: opts.concurrency, offline: opts.offline});
  const aliases = new Map();
  const retry = [...media].filter(([url, m]) => m.status === 'fail' && fallbackImageUrl(url)).map(([url]) => [url, fallbackImageUrl(url)]);
  if (retry.length) {
    const second = await checkImages(retry.map(([, alt]) => alt), {cacheDir: opts.cacheDir, concurrency: opts.concurrency, offline: opts.offline});
    for (const [url, alt] of retry) {
      media.set(alt, second.get(alt));
      if (second.get(alt)?.status === 'ok') aliases.set(url, alt);
    }
  }
  const plan = buildPlan(raw, {registry, imageStatus: (url) => media.get(url)?.status || 'unchecked', imageAlias: (url) => aliases.get(url) || url});
  plan.aliases = aliases;
  const batches = makeBatches(plan.entries, opts.batchSize);
  const errors = validatePlan(batches, registry);
  await fsp.mkdir(opts.out, {recursive: true});
  for (const b of batches) await fsp.writeFile(path.join(opts.out, `${b.name}.json`), JSON.stringify({format: 'tonphuc-cms', version: 1, records: b.records}, null, 1));
  const report = buildReport(plan, batches, media, errors);
  await fsp.writeFile(path.join(opts.out, 'report.json'), JSON.stringify(report, null, 1));
  await fsp.writeFile(path.join(opts.out, 'report.md'), reportMarkdown(report));
  await fsp.writeFile(path.join(opts.out, 'media.json'), JSON.stringify([...media.entries()].filter(([url]) => plan.images.has(url)).map(([url, m]) => ({url, ...m, refs: [...(plan.images.get(url) || [])]})), null, 1));
  console.log(JSON.stringify({counts: report.counts, images: {unique: report.images.unique, ok: report.images.ok, failed: report.images.failed.length}, validationErrors: errors.length}, null, 1));
  if (errors.length) {
    console.error(`Có ${errors.length} lỗi kiểm tra, xem report.md.`);
    process.exitCode = 1;
    return report;
  }
  if (opts.apply) {
    if (report.images.failed.length) console.warn(`Cảnh báo: ${report.images.failed.length} ảnh lỗi đã được bỏ khỏi bản ghi, mục liên quan để nháp.`);
    await runApply(plan, batches, media, opts);
  } else console.log(`Dry-run xong. Kết quả ở ${opts.out}`);
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
