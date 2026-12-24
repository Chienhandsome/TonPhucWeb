// Liên kết trong nội dung nhập từ web cũ: đổi về đường dẫn nội bộ và tách chữ để gắn link.
/** Web cũ và web hiện tại: link tới đây là link nội bộ. */
export const SITE_HOSTS = ['tonphuc.com', 'www.tonphuc.com', 'tonphuc.id.vn', 'www.tonphuc.id.vn'];
export type TextLink = { text: string; href: string };
export type Segment = { text: string; href?: string };

/** Trả đường dẫn dùng được, hoặc '' nếu trang đích không còn (khi đó chỉ hiện chữ). */
export function resolveHref(href: string, known: Set<string>): string {
  if (/^(mailto|tel):/i.test(href)) return href;
  let url: URL;
  try {
    url = new URL(href, 'https://tonphuc.com');
  } catch {
    return '';
  }
  if (!['http:', 'https:'].includes(url.protocol)) return '';
  if (!SITE_HOSTS.includes(url.hostname)) return url.href;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const found = [path, `/tag${path}`].find((p) => known.has(p)); // Web cũ đặt trang tag ngay ở gốc.
  return found ? found + url.search + url.hash : '';
}

/** Cắt đoạn chữ thành các phần có/không có link, theo thứ tự xuất hiện. */
export function linkSegments(text: string, links: TextLink[] = [], resolve: (href: string) => string): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  for (const link of links) {
    const label = link?.text || '';
    const start = label ? text.indexOf(label, at) : -1;
    if (start < 0) continue;
    const href = resolve(link.href);
    if (!href) continue;
    if (start > at) out.push({ text: text.slice(at, start) });
    out.push({ text: label, href });
    at = start + label.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
