// Loại ga, quy cách và ứng dụng của sản phẩm gas lạnh. Thuần hàm, không phụ thuộc server.
// Mọi chữ hiển thị lấy từ dữ liệu sản phẩm/bài viết thật; không có thông số tự viết.

export type GasKey = 'r32' | 'r410a' | 'r22' | 'r134a' | 'r404a' | 'r507a' | 'r407c' | 'r417a';
type Block = { type?: string; text?: string };
export type GasFacts = { title: string; brand?: string; origin?: string; packaging?: string; blocks?: Block[] };

// Thứ tự = thứ tự hiển thị thẻ "loại ga phổ biến". Chỉ R32…R507A là danh sách khách yêu cầu; R407C, R417a có sản phẩm thật nên giữ.
export const GAS_TYPES: { key: GasKey; label: string; popular: boolean; match: RegExp; article?: string }[] = [
  { key: 'r32', label: 'R32', popular: true, match: /(?<![\d.])(?:R\s?)?32(?![\d.])/i },
  { key: 'r410a', label: 'R410A', popular: true, match: /(?:R\s?)?410\s?a/i },
  { key: 'r22', label: 'R22', popular: true, match: /(?<![\d.])(?:R\s?)?22(?![\d.])/i, article: 'dia-chi-uy-tin-cung-cap-gas-lanh-r22-chat-luong-cao' },
  { key: 'r134a', label: 'R134a', popular: true, match: /(?:R\s?)?134\s?a/i },
  { key: 'r404a', label: 'R404A', popular: true, match: /(?:R\s?)?404\s?a/i },
  { key: 'r507a', label: 'R507A', popular: true, match: /(?:R\s?)?507\s?a?(?![\d])/i },
  { key: 'r407c', label: 'R407C', popular: false, match: /(?:R\s?)?407\s?c/i },
  { key: 'r417a', label: 'R417a', popular: false, match: /(?:R\s?)?417\s?a/i },
];

// Bài viết thật dùng cho khối "Cách chọn ga" (hiện khi bài tồn tại và đã xuất bản).
export const GUIDE_ARTICLES = [
  'so-sanh-gas-lanh-r134a-va-gas-r22',
  'gas-lanh-r410a-hay-gas-r22-loai-nao-tot-cho-may-lanh',
  'cac-loai-gas-lanh-dung-trong-cong-nghiep-va-ung-dung-cua-chung',
  'thay-gas-r410a-bang-r32-duoc-khong',
  'so-sanh-gas-lanh-an-do-my-va-trung-quoc-nen-chon-loai-nao-cho-may-lanh',
  'gas-r32-co-doc-khong',
  'gas-r410a-co-chay-khong',
];

export function gasTypeOf(title: string): GasKey | '' {
  for (const type of GAS_TYPES) if (type.match.test(title)) return type.key;
  return '';
}

const text = (blocks?: Block[]) => (blocks || []).map(b => b.text || '').join('\n');

/** Khối lượng bình (kg) từ ô quy cách, tiêu đề hoặc dòng "Trọng Lượng". Trả '' nếu không có. */
export function kgOf(product: GasFacts): string {
  const line = text(product.blocks).match(/^\s*Trọng Lượng\s*:\s*(.+)$/im)?.[1] || '';
  const source = [product.packaging || '', product.title, line].find(s => /(\d+(?:[.,]\d+)?)\s*(?:kg|ký|kgs)\b/i.test(s)) || '';
  const m = source.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|ký|kgs)\b/i);
  return m ? m[1].replace(',', '.') : '';
}

export const kgLabel = (kg: string) => `${kg} kg`;

/** Tên kèm quy cách để báo cho cửa hàng; quy cách đã có trong tên thì không lặp. */
export function productLabel(product: GasFacts): string {
  const packaging = (product.packaging || '').trim();
  const squeeze = (value: string) => value.toLowerCase().replace(/\s+/g, '');
  return packaging && !squeeze(product.title).includes(squeeze(packaging)) ? `${product.title} (${packaging})` : product.title;
}

/** Câu "Ứng dụng" do người nhập viết trong nội dung sản phẩm; '' nếu không có (không bịa). */
export function usageOf(blocks?: Block[]): string {
  for (const line of text(blocks).split('\n')) {
    const found = line.split(/ứng\s*d[ụu]ng\s*:/i);
    if (found.length < 2) continue;
    let value = found[found.length - 1].trim()
      .replace(/^gas\s+(?:lạnh\s+)?r?\d+\s?[a-z]?\s+(?:(?:ấn độ|mỹ\/usa|mỹ|trung quốc)\s+)?(?=(?:sử dụng|dùng|ứng dụng))/i, '');
    if (value.length < 12) continue;
    value = value.charAt(0).toUpperCase() + value.slice(1);
    if (value.length > 190) value = value.slice(0, 190).replace(/\s+\S*$/, '') + '…';
    return value;
  }
  return '';
}

/** Câu ứng dụng phổ biến nhất của một loại ga trong các sản phẩm thật; ghi nguồn ở nơi hiển thị. */
export function usageForType(items: { usage?: string }[]): string {
  const count = new Map<string, { text: string; n: number }>();
  for (const { usage } of items) {
    if (!usage) continue;
    const key = usage.toLowerCase().replace(/[\s.,…]+/g, ' ');
    const hit = count.get(key);
    if (hit) hit.n++; else count.set(key, { text: usage, n: 1 });
  }
  return Array.from(count.values()).sort((a, b) => b.n - a.n)[0]?.text || '';
}

export function brandOf(product: GasFacts): string {
  return (product.brand || '').trim();
}

export type GasFilter = { gas?: string; brand?: string; kg?: string };
type Filterable = GasFacts;

export function matchesGasFilter(product: Filterable, filter: GasFilter): boolean {
  if (filter.gas && gasTypeOf(product.title) !== filter.gas) return false;
  if (filter.brand && brandOf(product) !== filter.brand) return false;
  if (filter.kg && kgOf(product) !== filter.kg) return false;
  return true;
}

/** Các giá trị lọc có thật trong tập sản phẩm, kèm số lượng. */
export function gasFacets(products: Filterable[]) {
  const tally = (values: string[]) => {
    const map = new Map<string, number>();
    values.filter(Boolean).forEach(v => map.set(v, (map.get(v) || 0) + 1));
    return Array.from(map.entries());
  };
  return {
    gas: GAS_TYPES.map(t => [t.key, products.filter(p => gasTypeOf(p.title) === t.key).length] as [string, number]).filter(([, n]) => n > 0),
    brand: tally(products.map(brandOf)).sort((a, b) => a[0].localeCompare(b[0], 'vi')),
    kg: tally(products.map(kgOf)).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])),
  };
}

export const gasLabel = (key: string) => GAS_TYPES.find(t => t.key === key)?.label || key;

/** Sản phẩm cùng danh mục, ưu tiên cùng loại ga với sản phẩm đang xem. */
export function relatedProducts<T extends { slug: string; title: string; category: string }>(all: T[], current: T, limit = 3): T[] {
  const type = current.category === 'gas-lanh' ? gasTypeOf(current.title) : '';
  const rank = (p: T) => (type && gasTypeOf(p.title) === type ? 0 : 1);
  return all.filter(p => p.category === current.category && p.slug !== current.slug).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}
