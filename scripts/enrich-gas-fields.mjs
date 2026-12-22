// Dry-run: đề xuất brand / packaging / origin cho sản phẩm gas lạnh đã xuất bản.
// KHÔNG ghi database. Chỉ đọc bằng khóa công khai và xuất báo cáo CSV.
// Chạy: node scripts/enrich-gas-fields.mjs [thư-mục-xuất-báo-cáo]
import fs from 'node:fs';
import path from 'node:path';
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split('\n').filter(l => l.includes('=') && !l.startsWith('#')).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const out = process.argv[2] || '../TonPhucWeb-backups';
const GAS = [['r32', /\b(?:R\s?)?32\b/i], ['r410a', /\b(?:R\s?)?410\s?a\b/i], ['r22', /\b(?:R\s?)?22\b/i], ['r134a', /\b(?:R\s?)?134\s?a\b/i], ['r404a', /\b(?:R\s?)?404\s?a\b/i], ['r507a', /\b(?:R\s?)?507\s?a?\b/i], ['r407c', /\b(?:R\s?)?407\s?c\b/i], ['r417a', /\b(?:R\s?)?417\s?a\b/i]];
const BRANDS = [['Chemours Freon', /freon|chemour/i], ['Floron', /floron/i], ['Taisei', /taisei/i], ['Naron', /naron/i], ['Ruby', /ruby/i], ['Ecoron', /ecoron/i], ['ecoFreeze', /ecofreeze/i], ['Jincool', /jincool/i], ['Entalpia', /entalpia/i], ['Refron', /refron/i], ['Icool', /icool/i], ['Supon', /supon/i]];
const rows = []; for (let n = 0; ; n += 500) { const r = await fetch(`${url}/rest/v1/cms_records?select=*&status=eq.published&deleted_at=is.null&offset=${n}&limit=500`, { headers: { apikey: key } }); const d = await r.json(); rows.push(...d); if (d.length < 500) break; }
const gasCat = rows.find(r => r.kind === 'product_category' && r.slug === 'gas-lanh');
const text = p => (p.data.blocks || []).map(b => b.text || '').join('\n');
const line = (p, label) => (text(p).match(new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im')) || [])[1]?.trim();
const gasOf = t => GAS.find(([, re]) => re.test(t))?.[0] || '';
const kg = p => { const m = (p.title + '\n' + (line(p, 'Trọng Lượng') || '')).match(/(\d+(?:[.,]\d+)?)\s*(?:kg|ký|kgs)\b/i); return m ? m[1].replace(',', '.') : ''; };
const origin = p => line(p, 'Xuất Xứ')?.replace(/^thương hiệu\s*/i, '') || (p.title.match(/Ấn Độ|Trung Qu[oó]c|Malaysia|Hà Lan|Mỹ\/USA|Mỹ/i) || [])[0] || '';
const brand = p => BRANDS.find(([, re]) => re.test(p.title))?.[0] || '';
const products = rows.filter(r => r.kind === 'product' && r.data.category_id === gasCat.id && !/\[TEST\]/.test(r.title));
const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
const csv = [['slug', 'tieu_de', 'loai_ga', 'brand_hien_tai', 'brand_de_xuat', 'quy_cach_hien_tai', 'quy_cach_de_xuat', 'xuat_xu_hien_tai', 'xuat_xu_de_xuat'].join(',')];
const updates = []; const fullRows = []; const count = {}; let fill = { brand: 0, packaging: 0, origin: 0 };
for (const p of products) {
  const g = gasOf(p.title); count[g || 'khong_xac_dinh'] = (count[g || 'khong_xac_dinh'] || 0) + 1;
  const curP = (p.data.packaging || []).map(b => b.text).join(' '); const k = kg(p);
  const nb = !p.data.brand && brand(p), np = !curP && k ? `Bình ${k} kg` : '', no = !p.data.origin && origin(p);
  if (nb) fill.brand++; if (np) fill.packaging++; if (no) fill.origin++;
  if (nb || np || no) updates.push({ slug: p.slug, id: p.id, set: { ...(nb ? { brand: nb } : {}), ...(np ? { packaging: [{ type: 'paragraph', text: np }] } : {}), ...(no ? { origin: no } : {}) } });
  fullRows.push(p);
  csv.push([p.slug, p.title, g, p.data.brand, nb, curP, np, p.data.origin, no].map(q).join(','));
}
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'gas-fields-dry-run.csv'); fs.writeFileSync(file, '\ufeff' + csv.join('\n'));
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
fs.writeFileSync(path.join(out, `gas-fields-updates-${stamp}.json`), JSON.stringify(updates, null, 1));
fs.writeFileSync(path.join(out, `gas-products-backup-${stamp}.json`), JSON.stringify(fullRows, null, 1));
console.log('Bản cập nhật:', updates.length, 'sản phẩm; sao lưu:', `gas-products-backup-${stamp}.json`);
console.log('Sản phẩm gas (không tính [TEST]):', products.length, '\nĐếm theo loại ga (từ tiêu đề):', count, '\nSẽ điền (chỉ ô đang trống):', fill, '\nBáo cáo:', file);
