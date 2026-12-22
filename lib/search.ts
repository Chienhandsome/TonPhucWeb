// Tìm sản phẩm theo từng từ, không dấu; khách gõ "ga" hay "gas" đều như nhau. Thuần hàm.
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  .replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s+kg\b/g, '$1kg');

export function matchesSearch(parts: (string | undefined | null)[], query: string): boolean {
  const haystack = normalize(parts.filter(Boolean).join(' '));
  return normalize(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word === 'ga' ? 'gas' : word));
}
