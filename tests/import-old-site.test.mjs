import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as m from '../scripts/import-old-site.mjs';

const form = (extra = {}) => ({ten: 'Sản phẩm', tenkhongdau: 'san-pham-a', mota: '', noidung: '', title: '', keywords: '', description: '', id_danhmuc: '48|GAS LẠNH', id_list: '0|Chọn danh mục', masp: '', nhasanxuat: '', gia: '0', 'list_tags[]': [], noibat: false, hienthi: true, stt: '1', _imgs: ['../upload/sanpham/a.jpg'], ...extra});
const product = (id, extra) => ({id: String(id), form: form(extra)});
const cat1 = (id, extra = {}) => ({id: String(id), form: {ten: 'GAS LẠNH', tenkhongdau: 'gas-lanh', mota: '', noidung: '', hienthi: true, noibat: true, stt: '1', _imgs: ['../upload/sanpham/'], ...extra}});
const cat2 = (id, parent, extra = {}) => ({id: String(id), form: {ten: 'R22', tenkhongdau: 'gas-lanh-r22', mota: '', noidung: '', hienthi: true, stt: '1', id_danhmuc: `${parent}|GAS LẠNH`, _imgs: ['../upload/sanpham/'], ...extra}});
const raw = (extra = {}) => ({cat1: [cat1(48)], cat2: [], product: [], article: [], tag: [], slider: [], social: [], ...extra});
const byOld = (plan, kind, id) => plan.entries.find((e) => e.meta.oldKind === kind && e.meta.oldId === String(id));

test('slug trùng: mục đang hiện đứng trước giữ slug gốc, mục khác nhận hậu tố và bị ẩn, tránh slug khác đã có', () => {
  const plan = m.buildPlan(raw({product: [product(1, {hienthi: false}), product(2), product(3), product(4, {tenkhongdau: 'san-pham-a-2'})]}), {});
  assert.equal(byOld(plan, 'product', 2).rec.slug, 'san-pham-a');
  assert.equal(byOld(plan, 'product', 2).rec.status, 'published');
  assert.equal(byOld(plan, 'product', 1).rec.slug, 'san-pham-a-3'); // -2 đã là slug của sản phẩm 4
  assert.equal(byOld(plan, 'product', 3).rec.slug, 'san-pham-a-4');
  assert.equal(byOld(plan, 'product', 4).rec.slug, 'san-pham-a-2');
  for (const id of [1, 3]) assert.equal(byOld(plan, 'product', id).rec.status, 'hidden');
  assert.equal(plan.dupGroups.length, 1);
  const out = m.assignSlugs([{key: 'a', desired: 'x', visible: true}, {key: 'b', desired: 'x', visible: true}], {taken: new Set(['/x-2'])});
  assert.equal(out.get('b').slug, 'x-3');
  const reserved = m.assignSlugs([{key: 'a', desired: 'san-pham', visible: true}], {reserved: m.RESERVED_ROUTES});
  assert.equal(reserved.get('a').slug, 'san-pham-2');
});

test('giá: 0 và 903863797 (số điện thoại) để trống, kho luôn là "Liên hệ"', () => {
  assert.deepEqual(m.priceFrom('0'), {price: null, dropped: ''});
  assert.equal(m.priceFrom('903863797').price, null);
  assert.match(m.priceFrom('903863797').dropped, /điện thoại/);
  const plan = m.buildPlan(raw({product: [product(1, {gia: '903863797'}), product(2, {tenkhongdau: 'b', gia: '0'})]}), {});
  for (const id of [1, 2]) {
    const {data} = byOld(plan, 'product', id).rec;
    assert.ok(!('price' in data));
    assert.equal(data.stock_status, 'contact');
  }
  assert.equal(plan.notes.priceDropped.length, 1);
});

test('mã sản phẩm và xuất xứ: không nhét trạng thái vào SKU, chỉ chuẩn hóa khoảng trắng/hoa thường', () => {
  assert.equal(m.skuFrom('CÒN HÀNG'), '');
  assert.equal(m.skuFrom('h'), '');
  assert.equal(m.skuFrom(' GLR417 '), 'GLR417');
  assert.equal(m.normalizeOrigin('ẤN ĐỘ'), 'Ấn Độ');
  assert.equal(m.normalizeOrigin('Trung Quốc '), 'Trung Quốc');
  assert.equal(m.normalizeOrigin('Nhật Bàn'), 'Nhật Bàn');
  assert.equal(m.normalizeOrigin('INDIA'), 'India');
});

test('trạng thái: hiện -> xuất bản, ẩn -> hidden, thiếu ảnh/danh mục hoặc ảnh lỗi -> nháp, luôn truyền status', () => {
  const plan = m.buildPlan(raw({product: [product(1), product(2, {tenkhongdau: 'b', hienthi: false}), product(3, {tenkhongdau: 'c', _imgs: ['../upload/sanpham/']}), product(4, {tenkhongdau: 'd', id_danhmuc: '0|Chọn danh mục'}), product(5, {tenkhongdau: 'e', _imgs: ['../upload/sanpham/hong.jpg']})]}), {imageStatus: (url) => (url.endsWith('hong.jpg') ? 'fail' : 'ok')});
  const status = (id) => byOld(plan, 'product', id).rec.status;
  assert.deepEqual([1, 2, 3, 4, 5].map(status), ['published', 'hidden', 'draft', 'draft', 'draft']);
  assert.match(byOld(plan, 'product', 5).meta.reasons.join(), /không tải được/);
  assert.ok(plan.entries.every((e) => ['published', 'hidden', 'draft'].includes(e.rec.status)));
  const slider = m.buildPlan(raw({slider: [{id: '1', form: {ten: 'a', link: 'https://tonphuc.com/gas-lanh', hienthi: true, stt: '1', _imgs: ['../upload/hinhanh/a.png']}}, {id: '2', form: {ten: 'b', hienthi: true, stt: '2', _imgs: []}}, {id: '3', form: {ten: 'c', hienthi: false, stt: '3', _imgs: ['../upload/hinhanh/c.png']}}]}), {});
  assert.deepEqual(['1', '2', '3'].map((id) => byOld(slider, 'slider', id).rec.status), ['published', 'draft', 'hidden']);
});

test('lọc danh mục thử và con của nó', () => {
  const plan = m.buildPlan(raw({cat1: [cat1(48), cat1(90, {ten: 'test cấp 1', tenkhongdau: 'test-cap-1'})], cat2: [cat2(75, 48), cat2(91, 90, {tenkhongdau: 'con-cua-test', ten: 'Con'}), cat2(92, 48, {ten: 'test', tenkhongdau: 'test'})]}), {});
  assert.deepEqual(plan.entries.map((e) => e.rec.slug), ['gas-lanh', 'gas-lanh-r22']);
  assert.equal(plan.skipped.length, 3);
  assert.ok(m.isTestName('Test cấp 2') && m.isTestName(' test ') && !m.isTestName('Test máy nén'));
});

test('legacy_path chỉ cho mục giữ slug gốc hợp lệ, không cho mục đổi slug/hậu tố', () => {
  const plan = m.buildPlan(raw({product: [product(1), product(2), product(3, {tenkhongdau: 'óng-dòng-thùng', ten: 'Ống đồng'})]}), {});
  assert.equal(byOld(plan, 'product', 1).rec.data.legacy_path, '/san-pham-a');
  assert.ok(!('legacy_path' in byOld(plan, 'product', 2).rec.data));
  assert.ok(!('legacy_path' in byOld(plan, 'product', 3).rec.data));
  assert.equal(byOld(plan, 'cat1', 48).rec.data.legacy_path, '/gas-lanh');
  // slug trùng đường dẫn snapshot bị giữ chỗ: validate yêu cầu legacy_path và mục không-primary không được chiếm
  const registry = new Set(['/san-pham-a', '/san-pham-a-2']);
  const withRegistry = m.buildPlan(raw({product: [product(1), product(2)]}), {registry});
  assert.equal(byOld(withRegistry, 'product', 2).rec.slug, 'san-pham-a-3');
  assert.deepEqual(m.validatePlan(m.makeBatches(withRegistry.entries), registry), []);
});

test('chuẩn hóa slug lạ/rỗng; slug đổi mà đang hiện thì nháp, ẩn thì giữ ẩn', () => {
  assert.equal(m.normalizeSlug('óng-dòng-thái-lan-thùng', 'x').slug, 'ong-dong-thai-lan-thung');
  assert.equal(m.normalizeSlug('gas-lanh-r410a-myusa-freon-chemour’s-binh-113kg', 'x').slug, 'gas-lanh-r410a-myusa-freon-chemour-s-binh-113kg');
  assert.deepEqual(m.normalizeSlug('', 'Ống đồng Đài Loan'), {slug: 'ong-dong-dai-loan', changed: true, why: 'đường dẫn cũ rỗng, tạo từ tên'});
  assert.equal(m.normalizeSlug('', '', 'san-pham-423').slug, 'san-pham-423');
  assert.equal(m.normalizeSlug('ok-slug', 'x').changed, false);
  const plan = m.buildPlan(raw({product: [product(1, {tenkhongdau: 'chemour’s', ten: 'A'}), product(2, {tenkhongdau: 'chemour’s-2', ten: 'B', hienthi: false}), product(3, {tenkhongdau: '', ten: ''})]}), {});
  assert.deepEqual([1, 2, 3].map((id) => byOld(plan, 'product', id).rec.status), ['draft', 'hidden', 'draft']);
  assert.equal(byOld(plan, 'product', 1).rec.slug, 'chemour-s');
  assert.match(byOld(plan, 'product', 3).rec.title, /chưa có tên/);
  assert.ok(m.SLUG_RE.test(byOld(plan, 'product', 3).rec.slug));
});

test('HTML cũ: bỏ script/iframe/form/on*=, link javascript:, ảnh ngoài tonphuc.com; giữ chữ, danh sách, bảng, link nội bộ', () => {
  const html = '<h2 onclick="x()">Tiêu đề</h2><p style="color:red" onmouseover="evil()">Xin <b>chào</b> <a href="https://tonphuc.com/gas-lanh" onclick="y()">gas lạnh</a> và <a href="javascript:alert(1)">bẫy</a><script>alert(1)</script><iframe src="https://evil.test"></iframe></p>' +
    '<img src="javascript:alert(1)" onerror="z()"><img src="http://blocklanh.com/upload/images/11.jpg"><img src="https://tonphuc.com/upload/images/a%20b.jpg" alt="Ảnh">' +
    '<ul><li>Một</li><li>Hai</li></ul><ol start="3"><li>Ba</li></ol><table><tr><th>A</th><td>B</td></tr></table><form><input name="x"></form><p>Dòng 1<br>Dòng 2</p>';
  const r = m.htmlToBlocks(html);
  const text = JSON.stringify(r.blocks);
  assert.ok(!/<|onclick|onmouseover|onerror|alert\(1\)|evil/.test(text.replace('javascript:alert(1)', '')), text);
  assert.ok(!text.includes('javascript:'));
  assert.deepEqual(r.blocks.map((b) => b.type), ['heading', 'paragraph', 'image', 'paragraph', 'paragraph', 'paragraph', 'table', 'paragraph', 'paragraph']);
  assert.equal(r.blocks[1].text, 'Xin chào gas lạnh và bẫy');
  assert.deepEqual(r.blocks[1].links, [{text: 'gas lạnh', href: 'https://tonphuc.com/gas-lanh'}]);
  assert.equal(r.blocks[2].src, 'https://tonphuc.com/upload/images/a%20b.jpg');
  assert.deepEqual([r.blocks[3].text, r.blocks[4].text, r.blocks[5].text], ['• Một', '• Hai', '3. Ba']);
  assert.deepEqual(r.blocks[6].rows, [['A', 'B']]);
  assert.equal(r.rejectedImages.length, 2);
  assert.ok(r.removed.script && r.removed.iframe && r.removed.form);
  assert.equal(m.blocksToText(r.blocks).split('\n').slice(-2).join('|'), 'Dòng 1|Dòng 2');
  // chỉ ra đúng 4 loại khối mà trigger cms_validate_record cho phép
  assert.ok(r.blocks.every((b) => ['paragraph', 'heading', 'image', 'table'].includes(b.type)));
});

test('schema_json: bóc thẻ script bọc ngoài, giữ nguyên JSON; JSON hỏng bị bỏ và báo', () => {
  const one = m.stripLdJsonWrapper('<script type="application/ld+json">\n{"@type":"Article"}\n</script>');
  assert.deepEqual(one, {text: '{"@type":"Article"}', unwrapped: true});
  const two = m.stripLdJsonWrapper('<script type="application/ld+json">{"a":1}</script>\n<script type="application/ld+json">{"b":2}</script>');
  assert.deepEqual(JSON.parse(two.text), [{a: 1}, {b: 2}]);
  assert.equal(m.stripLdJsonWrapper('{"a":1}').unwrapped, false);
  const plan = m.buildPlan(raw({cat1: [cat1(48, {schemajson: '<script type="application/ld+json">{"@type":"Article"}</script>'}), cat1(49, {tenkhongdau: 'b', ten: 'B', schemajson: '{hỏng'})]}), {});
  assert.equal(byOld(plan, 'cat1', 48).rec.data.schema_json, '{"@type":"Article"}');
  assert.ok(!('schema_json' in byOld(plan, 'cat1', 49).rec.data));
  assert.equal(plan.notes.schemaInvalid.length, 1);
});

test('SEO cũ giữ nguyên văn; tag, danh mục cấp 2 và ảnh phụ được nối đúng', () => {
  const plan = m.buildPlan(raw({cat2: [cat2(75, 48)], tag: [{id: '45', form: {ten: 'Gas Lạnh R22', hienthi: true, stt: '1'}}], product: [product(1, {title: ' Tiêu đề  SEO ', keywords: 'a,b ,c', description: 'Mô tả', id_list: '75|R22', 'list_tags[]': ['45|Gas Lạnh R22', '99|Không có'], _imgs: ['../upload/sanpham/a.jpg', '../upload/hinhthem/b.jpg', '../upload/sanpham/a.jpg']})]}), {});
  const {data} = byOld(plan, 'product', 1).rec;
  assert.equal(data.seo_title, ' Tiêu đề  SEO ');
  assert.equal(data.seo_keywords, 'a,b ,c');
  assert.equal(data.secondary_category_id, byOld(plan, 'cat2', 75).rec.id);
  assert.deepEqual(data.tag_ids, [byOld(plan, 'tag', 45).rec.id]);
  assert.deepEqual(data.gallery, ['https://tonphuc.com/upload/hinhthem/b.jpg']);
  assert.equal(plan.notes.tagsDropped.length, 1);
  assert.equal(byOld(plan, 'tag', 45).rec.slug, 'gas-lanh-r22');
});

test('bài viết: bản ghi redirect /slug -> /bai-viet/slug chỉ cho bài xuất bản, không che sản phẩm/danh mục', () => {
  const article = (id, extra) => ({id: String(id), form: {ten: `Bài ${id}`, tenkhongdau: `bai-${id}`, mota: 'Tóm tắt', noidung: '<p>Nội dung</p>', hienthi: true, noibat: false, stt: '1', _imgs: ['../upload/sanpham/x.jpg'], ...extra}});
  const plan = m.buildPlan(raw({product: [product(1, {tenkhongdau: 'bai-3'})], article: [article(1), article(2, {hienthi: false}), article(3), article(4, {_imgs: []})]}), {});
  const redirects = plan.entries.filter((e) => e.rec.kind === 'redirect');
  assert.deepEqual(redirects.map((e) => e.rec.data), [{from: '/bai-1', to: '/bai-viet/bai-1'}]);
  assert.deepEqual(plan.entries.filter((e) => e.rec.kind === 'article').map((e) => e.rec.status), ['published', 'hidden', 'published', 'draft']);
  assert.equal(plan.redirectSkipped.length, 3);
  assert.deepEqual(m.validatePlan(m.makeBatches(plan.entries)), []);
  const map = m.urlMap(plan.entries).find((u) => u.oldKind === 'article' && u.oldId === '1');
  assert.deepEqual([map.oldUrl, map.newUrl], ['/bai-1', '/bai-viet/bai-1']);
});

test('kiểm tra phía client giống cms_save: bắt slug sai, cấp 2 sai cha, xuất bản thiếu ảnh/danh mục, khối sai', () => {
  const plan = m.buildPlan(raw({cat2: [cat2(75, 48)], product: [product(1)]}), {});
  const batches = m.makeBatches(plan.entries);
  assert.deepEqual(m.validatePlan(batches), []);
  const bad = structuredClone(batches);
  const prod = bad.find((b) => b.label === 'products').records[0];
  prod.slug = 'Sai Slug';
  delete prod.data.image;
  prod.data.secondary_category_id = bad[0].records[0].id;
  prod.data.blocks = [{type: 'list', text: 'x'}];
  prod.data.schema_json = '{';
  const text = m.validatePlan(bad).map((e) => e.error).join('|');
  for (const re of [/Slug chỉ gồm/, /ảnh chính/, /cấp 2 phải thuộc/, /Loại khối/, /Schema JSON/]) assert.match(text, re);
  const order = structuredClone(batches).reverse();
  assert.ok(m.validatePlan(order).some((e) => /Danh mục/.test(e.error))); // danh mục phải nhập trước sản phẩm
});

test('lô ≤ 500 mục theo thứ tự danh mục -> tag -> slider/social -> sản phẩm -> bài viết -> redirect', () => {
  const many = Array.from({length: 7}, (_, i) => product(i + 1, {tenkhongdau: `p-${i + 1}`}));
  const plan = m.buildPlan(raw({product: many, tag: [{id: '1', form: {ten: 'T', hienthi: true, stt: '1'}}]}), {});
  const batches = m.makeBatches(plan.entries, 3);
  assert.deepEqual(batches.map((b) => b.label), ['categories-level1', 'tags', 'products', 'products', 'products']);
  assert.ok(batches.every((b) => b.records.length <= 3));
  assert.equal(m.makeBatches(plan.entries, 9999).every((b) => b.records.length <= 500), true);
});

test('id ổn định để chạy lại không nhân đôi', () => {
  assert.equal(m.stableId('product:1'), m.stableId('product:1'));
  assert.notEqual(m.stableId('product:1'), m.stableId('product:2'));
  assert.match(m.stableId('x'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const a = m.buildPlan(raw({product: [product(1)]}), {}).entries.map((e) => e.rec.id);
  const b = m.buildPlan(raw({product: [product(1)]}), {}).entries.map((e) => e.rec.id);
  assert.deepEqual(a, b);
});

test('tải ảnh: chỉ tonphuc.com, kiểm tra chữ ký ảnh và dung lượng, cache, không gọi mạng thật', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'img-'));
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.endsWith('ok.png')) return new Response(png, {status: 200, headers: {'content-type': 'image/png'}});
    if (url.endsWith('html.png')) return new Response('<html></html>', {status: 200, headers: {'content-type': 'text/html'}});
    return new Response('', {status: 404});
  };
  const urls = ['https://tonphuc.com/upload/ok.png', 'https://tonphuc.com/upload/html.png', 'https://tonphuc.com/upload/missing.png', 'https://evil.test/a.png'];
  const first = await m.checkImages(urls, {cacheDir: dir, fetchImpl, delayMs: 0});
  assert.equal(first.get(urls[0]).status, 'ok');
  assert.equal(first.get(urls[0]).mime, 'image/png');
  assert.equal(first.get(urls[1]).status, 'fail');
  assert.match(first.get(urls[2]).error, /404/);
  assert.equal(first.get(urls[3]).status, 'fail');
  assert.ok(!calls.some((u) => u.includes('evil.test')));
  assert.ok(readdirSync(dir).some((f) => f.endsWith('.png')));
  const before = calls.length;
  const second = await m.checkImages([urls[0]], {cacheDir: dir, fetchImpl, delayMs: 0});
  assert.equal(second.get(urls[0]).status, 'ok');
  assert.equal(calls.length, before); // lấy từ cache
  const offline = await m.checkImages(['https://tonphuc.com/upload/new.png'], {cacheDir: dir, fetchImpl, offline: true});
  assert.equal([...offline.values()][0].status, 'unchecked');
  assert.equal(m.resolveSiteImage('../upload/sanpham/'), null);
  assert.equal(m.resolveSiteImage('../upload/sanpham/a b.jpg'), 'https://tonphuc.com/upload/sanpham/a%20b.jpg');
  assert.equal(m.resolveSiteImage('http://blocklanh.com/upload/a.jpg'), null);
  assert.equal(m.fallbackImageUrl('https://tonphuc.com/dongdau/600x461/2/upload/sanpham/x.png'), 'https://tonphuc.com/upload/sanpham/x.png');
});

test('--apply: idempotent (bỏ qua bản ghi y hệt, gửi version cho bản ghi đã có), dừng khi trùng slug khác id; thay URL ảnh', async () => {
  const records = [{id: 'id-1', kind: 'tag', title: 'T', slug: 't', status: 'published', data: {icon: 'https://tonphuc.com/upload/a.png'}}, {id: 'id-2', kind: 'tag', title: 'U', slug: 'u', status: 'published', data: {}}];
  const imageMap = new Map([['https://tonphuc.com/upload/a.png', 'https://x.supabase.co/storage/v1/object/public/images/cms/a.png']]);
  const sent = [];
  const existing = [{id: 'id-1', kind: 'tag', slug: 't', title: 'T', status: 'published', data: {icon: 'https://x.supabase.co/storage/v1/object/public/images/cms/a.png'}, version: 3, deleted_at: null}, {id: 'id-2', kind: 'tag', slug: 'u', title: 'Cũ', status: 'draft', data: {}, version: 5, deleted_at: null}];
  const client = {
    from: () => ({select: () => ({in: async (col, values) => ({data: existing.filter((r) => values.includes(r[col])), error: null})})}),
    rpc: async (name, args) => {
      sent.push([name, args]);
      return {data: args.items.length, error: null};
    },
  };
  const log = () => {};
  const total = await m.applyBatches(client, [{name: 'b1', records}], imageMap, log);
  assert.equal(total, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'cms_import');
  assert.deepEqual(sent[0][1].items.map((i) => [i.id, i.version]), [['id-2', 5]]);
  const again = await m.applyBatches(client, [{name: 'b1', records: [records[0]]}], imageMap, log);
  assert.equal(again, 0);
  assert.equal(sent.length, 1);
  const clash = {...client, from: () => ({select: () => ({in: async (col, values) => ({data: col === 'slug' ? [{id: 'khac', kind: 'tag', slug: 't'}] : [], error: null})})})};
  await assert.rejects(() => m.applyBatches(clash, [{name: 'b2', records: [records[0]]}], imageMap, log), /đã thuộc bản ghi khác/);
  assert.deepEqual(m.replaceUrls({a: ['https://tonphuc.com/upload/a.png', 'x'], b: {c: 'https://tonphuc.com/upload/a.png'}}, imageMap), {a: [imageMap.get('https://tonphuc.com/upload/a.png'), 'x'], b: {c: imageMap.get('https://tonphuc.com/upload/a.png')}});
});

test('--apply từ chối khi thiếu --yes và không nhận mật khẩu từ tham số', async () => {
  assert.throws(() => m.parseArgs(['--password', 'x']), /không hỗ trợ/);
  assert.equal(m.parseArgs(['--raw', 'a', '--out', 'b', '--cache-dir', 'c']).apply, false);
  const dir = mkdtempSync(path.join(tmpdir(), 'raw-'));
  await assert.rejects(() => m.main(['--raw', dir, '--out', path.join(dir, 'o'), '--cache-dir', path.join(dir, 'c'), '--offline', '--apply']), /--yes/);
});
