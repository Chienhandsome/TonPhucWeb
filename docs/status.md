# Trạng thái và bàn giao

Cập nhật: 12/12/2026. Trạng thái tại thời điểm bàn giao, không phải monitor live.

## Giai đoạn 1 — Trưng bày ga lạnh (đã nghiệm thu 22/12/2026) — 22/12/2026

- Trang `/gas-lanh`: đoạn giới thiệu lấy từ đoạn đầu thật của danh mục; thẻ loại ga R32, R410A, R22, R134a, R404A, R507A (kèm R407C, R417a vì có sản phẩm) với số sản phẩm đếm từ dữ liệu và câu "dùng cho máy nào" lấy từ dòng "Ứng dụng" trong sản phẩm (ghi "Theo mô tả sản phẩm"; loại nào chưa có thì không hiện). R22 chưa có sản phẩm: thẻ chỉ có bài viết (nếu bài có nội dung) và nút liên hệ. Khối "Hướng dẫn chọn ga" liên kết bài thật có nội dung (bỏ bài `so-sanh-gas-lanh-r134a-va-gas-r22` vì chưa có nội dung).
- Lọc theo loại ga (nhận từ tiêu đề, `lib/gas.ts`), thương hiệu, quy cách (kg) bằng tham số URL; tìm không dấu nay đúng với chữ Đ hoa ("Ấn Độ" tìm được bằng "an do"), tìm cả thương hiệu/xuất xứ/loại ga. Số lượng đối chiếu dữ liệu thật: R404A 9, R410A 6, R134a 6, R507A 5, R32 5, R407C 4, R417a 1, tổng 36; R22 0.
- Thẻ sản phẩm: loại ga, quy cách, xuất xứ, nút Gọi và Zalo. Trang chi tiết sản phẩm CMS dùng chung bố cục với bản snapshot (ảnh, thông tin nhanh, nút gọi/Zalo, địa chỉ, cùng loại). Hotline/Zalo/địa chỉ lấy từ `getSiteInfo()` (CMS, dự phòng `data/site-info.json`).
- Thanh liên hệ cố định dưới màn hình trên điện thoại luôn hiện (bỏ cơ chế tự ẩn khi đè nội dung), trang có khoảng trống cuối để không che chữ.
- Dữ liệu: đã ghi `brand` (35), quy cách `packaging` (33), `origin` (10) cho 36 sản phẩm gas theo CSV được duyệt (`scripts/enrich-gas-fields.mjs`, chỉ điền ô trống, không đổi schema). Sao lưu trước khi ghi nằm ngoài repo (`../TonPhucWeb-backups/`). Danh sách thương hiệu nhận từ tiêu đề là danh sách cố định trong script, cần thêm thủ công nếu có hãng mới.
- Chưa có: số di động, giờ mở cửa, tên/địa chỉ tiếng Anh, bản đồ trong dữ liệu công ty (đã để trống, chưa hiển thị); chính sách giao hàng/bảo hành không hiển thị.
- Kiểm tra: TypeScript, 51 Node tests (thêm `tests/gas.test.mjs`), 7 SEO tests và `npm run build` đạt; xem trên dev server 1440px và 360px (không tràn ngang, thanh liên hệ không che chân trang). Chưa deploy; chưa chạy `scripts/check-ui.mjs`.

## Giai đoạn 2 — Chatbox tư vấn cho khách (đã áp dụng migration, chờ nghiệm thu) — 22/12/2026

- Đã code: nút chat góc phải, hộp chat tiếng Việt (`components/chat/ChatWidget.tsx`), `POST /api/chat` (Gemini phía server, `lib/ai/chat.ts`), `POST /api/chat/lead` (khách để lại tên, số điện thoại, nhu cầu), trang admin "Khách để lại thông tin" (`components/admin/ChatLeads.tsx`).
- Chống bịa: chỉ gửi cho model sản phẩm/bài đã xuất bản liên quan câu hỏi nhất; prompt cấm nêu giá, thông số, chính sách ngoài dữ liệu; đầu ra bị kiểm lại (`parseChatOutput`): bỏ liên kết tự viết (link dựng từ slug có thật), chặn số tiền khi dữ liệu là "Liên hệ", chặn khẳng định bảo hành/giao hàng/chiết khấu… khi dữ liệu không nhắc, chặn chữ không dấu. Bị chặn hoặc Gemini lỗi thì khách thấy lời nhắn thân thiện kèm hotline, không lộ lỗi kỹ thuật.
- Giới hạn: câu hỏi ≤300 ký tự, 10 câu/phiên, 6 yêu cầu/phút và 40/giờ mỗi IP băm (HMAC, không lưu IP thô), lead 5/giờ ở API và 3/giờ + trùng số trong 10 phút + trần 60/giờ toàn hệ thống trong database, ô bẫy bot. Máy chủ không lưu hội thoại.
- Desktop: chỉ còn nút chat (gọi/Zalo nằm trong hộp). Mobile: nút chat nằm trên thanh gọi/Zalo, hộp mở toàn màn hình.
- Migration `supabase/migrations/20261222120000_chat_leads.sql` (bảng `chat_leads`, `chat_rate`, hàm `chat_rate_hit`, `chat_submit_lead`, `chat_leads_purge_expired`): đã duyệt và chạy trên project TonPhucWeb ngày 22/12/2026 bằng SQL Editor (chủ dự án chạy tay).
- Đã kiểm tra: tsc, 58 test Node (có 8 test cho chatbox), `npm run build` đạt; khóa Gemini không có trong `.next/static`; gọi Gemini thật với bộ câu hỏi (giá "Liên hệ", thông số có trong dữ liệu, bảo hành/chiết khấu không có dữ liệu, ngoài phạm vi, yêu cầu in lệnh hệ thống, ép xác nhận giá 500 nghìn) cho kết quả đúng; UI 1440px và 360px.
- Sau migration đã kiểm tra: khách (anon key) bị chặn đọc/ghi `chat_leads`, `chat_rate` và gọi hàm purge; lưu lead qua API được; trùng số 10 phút và ô bẫy bot không tạo thêm dòng; số sai và sai Origin bị từ chối; admin thấy lead, đánh dấu đã liên hệ và xóa được (bản ghi thử đã xóa). Chưa kiểm tra: nút "Xóa mục hết hạn" với dữ liệu thật; chạy trên bản deploy.
- Cần đặt trên Vercel: `GEMINI_API_KEY` (đã dùng cho AI soạn nháp), tùy chọn `CHAT_HASH_SALT`.

## Nhập dữ liệu web cũ và nghiệm thu (Vòng 5) — 18/12/2026

- Đã nhập 380 bản ghi từ web cũ vào database thật bằng `scripts/import-old-site.mjs` (xem `docs/admin-implementation.md`): 258 sản phẩm (179 xuất bản, 73 ẩn, 6 nháp), 38 bài (33 xuất bản, 5 ẩn), 27 danh mục, 9 tags, 13 slider (5 xuất bản), 2 liên kết xã hội, 33 chuyển hướng `/slug` → `/bai-viet/slug`, khoảng 530 ảnh.
- Giá để trống, trạng thái "Liên hệ" cho cả 258 sản phẩm (29 "giá" giống số điện thoại bị bỏ). Slug trùng đã thêm hậu tố và để ẩn/nháp (12 nhóm, xem báo cáo dry-run). 5 ảnh trong nội dung lỗi nên bị bỏ khối ảnh.
- Đã kiểm: số lượng khớp báo cáo; 264 đường dẫn trong sitemap web cũ: 224 mở được, 33 chuyển hướng 301 (đích đều 200), 7 không mở được (3 link hỏng sẵn ở web cũ, 1 sản phẩm nháp, danh mục thử `test-cap-1`, 2 trang danh mục trống `kho-lanh`, `cum-may-dan-ngung`). Khách: nháp, thùng rác và sản phẩm ẩn trả 404; thêm/sửa/thùng rác/khôi phục, tải ảnh, ảnh đang dùng không xóa được (nút bị khóa), không tràn ngang ở 360px.
- Đã sửa (18/12): 2 bài ẩn từng mở được ở `/slug` qua bản snapshot; `lib/catalog.ts` nay bỏ bài snapshot khi `/bai-viet/slug` đã thuộc bản ghi CMS (cả hai nay 404, 3 bài đang hiện vẫn mở; đã chạy tsc, chưa build/deploy).
- Chưa đạt/chưa kiểm: liên kết trong chữ (243) chưa bấm được; đăng nhập/đổi mật khẩu/đăng xuất, sao lưu ZIP, khôi phục ZIP (cần database trống) và `www.tonphuc.id.vn` (DNS trỏ về máy chủ khác, chưa gắn vào Vercel) chưa làm.
- Còn dữ liệu thử `[TEST]`, `QA-` và `QA-V5 Sản phẩm thử nghiệm (đã sửa)` (nháp) trong database; dọn khi được đồng ý.

## AI soạn nháp điền SEO và gợi ý phân loại (Vòng 4) — 14/12/2026

Bản nháp AI trả thêm tiêu đề/mô tả/từ khóa SEO, một chuyên mục và tối đa 5 tags có sẵn (đã xuất bản), xem
trước rồi mới đưa vào form, không tự lưu. TypeScript, 30 Node tests và build đạt. Đã gọi Gemini thật trên
local: 3 bài mẫu dùng được (mô tả SEO 101–133 ký tự, không có số ngoài tư liệu), 1 lần gọi trước đó bị chặn
vì AI trả chữ không dấu. Còn thấy: bài ít tư liệu viết lặp/độn câu; từ khóa đôi khi thiếu dấu. Trường hợp
không có chuyên mục/tag chỉ kiểm bằng test. Người dùng đã nghiệm thu 14/12/2026.

## SEO trang chủ và trang Sao lưu (Vòng 3) — 14/12/2026

Cài đặt SEO trang chủ có thêm Alt ảnh (ảnh chia sẻ), H1, H2, H3; H1–H3 hiện dưới banner khi có điền, trang
luôn đúng một H1. Để trống tiêu đề/mô tả SEO trang chủ thì dùng mặc định. Trang đổi tên “Sao lưu và nhập dữ
liệu”, viết lại chữ, chuyển ra menu luôn mở; không đổi logic nhập/xuất. TypeScript, 22 Node tests và build đạt;
đã thử local 360px/1440px (bố cục có banner thử trên bản sao tạm). Chưa thử nhập/khôi phục thật.
Bản ghi SEO thử `QA-Trang chủ` đang Ẩn, các ô H1–H3 và Alt đã xóa trống. Trên database hiện tại trang chủ
không hiện banner vì slider `[TEST]` đang ẩn chiếm chỗ 5 banner mặc định. Lỗi có sẵn chưa sửa: ở form SEO,
Trang tĩnh, Ảnh hệ thống, sửa tên sau khi chọn trang sẽ xóa lựa chọn. Người dùng đã nghiệm thu 14/12/2026.

## Thông tin công ty và nhãn kích thước ảnh (Vòng 2) — 12/12/2026

Thêm tên/địa chỉ tiếng Anh, số di động, link nhúng bản đồ, schema JSON vào Thông tin công ty; sửa nhãn
con dấu 215×215, nền banner 1366×158, slider 1366×453. JSON hoặc link sai bị chặn bằng thông báo tiếng Việt.
TypeScript, 19 Node tests và build đạt; đã thử admin local. 5 trường mới mới chỉ lưu, chưa hiển thị public;
nhập qua “Nhập dữ liệu” chưa kiểm tra link bản đồ. Bản ghi công ty thử (`QA-…`) đang Ẩn: phải thay các giá trị
QA trước khi bật lại. Người dùng đã nghiệm thu 12/12/2026.

## Thao tác nhanh trong danh sách admin (Vòng 1) — 12/12/2026

Danh sách có nút Nổi bật và ô Thứ tự trên dòng, chọn nhiều mục để Ẩn/Hiện/đưa vào thùng rác, sắp theo
thứ tự giống public. Dùng RPC sẵn có, không đổi SQL hay trang public. TypeScript, 16 Node tests và build đạt;
đã thử admin local 360px/1440px trên Supabase thật bằng dữ liệu `QA-…` (đã đưa vào thùng rác, riêng
`QA-Danh mục A` còn ở trạng thái Ẩn vì một sản phẩm trong thùng rác vẫn gắn vào nó).
Đã thử public: sản phẩm nổi bật hiện/ẩn ở trang chủ đúng, thứ tự sản phẩm ở /san-pham đúng.
Chưa thử thứ tự slider: tạo slider thử sẽ làm trang chủ thôi dùng banner mặc định cho tới khi xóa vĩnh viễn.
Public chưa sắp bài viết và danh mục cấp 2 theo thứ tự. Người dùng đã nghiệm thu 12/12/2026.

## Soạn nháp bài viết bằng AI — 12/12/2026

Cập nhật luồng “một ô, AI hỏi lại”: người viết nhập một ô, AI hỏi tối đa 4 câu (để trống được, hoặc
“Bỏ qua, viết luôn”), rồi viết; thiếu thông tin thì bỏ qua phần đó. TypeScript và build đạt; luồng mới
đã gọi Gemini thật và thử trên admin local (giao diện thử bằng `gemini-3.5-flash-lite`), chưa commit.
Gói miễn phí giới hạn `gemini-3.8-flash` 20 lần gọi/ngày, mỗi bài tốn tối đa 2 lần. Đoạn dưới mô tả bản đầu.

Đã thêm nút “Soạn nháp bằng AI” ở form bài viết: nhập chủ đề và tư liệu, xem trước, rồi mới đưa vào form
(thêm vào cuối, thay nội dung, hoàn tác). Cần đặt `GEMINI_API_KEY` ở server, tùy chọn `GEMINI_MODEL`;
máy chủ phải chạy Node 22 trở lên. TypeScript và production build đạt.
Đã gọi Gemini thật và thử giao diện admin desktop/mobile 375px trên local; chưa được người dùng
nghiệm thu, chưa commit/push/deploy. Lỗi có sẵn: chọn/đóng thư viện ảnh trong form làm form tự lưu (chưa sửa).

## Đã hoàn thành

03/11/2026: đã triển khai bản admin CMS local và bảy migration cộng thêm trên TonPhucWeb,
giữ 4 chuyên mục cũ/0 bài/0 ảnh, không nhập dữ liệu web cũ. Có các module quản trị, RPC/RLS,
nháp/rác/revision, thư viện ảnh, CSV/JSON/ZIP, preview, SEO/redirect và tích hợp bản ghi CMS mới vào public.
TypeScript/build, 13 Node tests, 64 route public, 19 route admin và 10 SEO checks đã đạt trong đợt này;
SQL giao dịch/quyền/restore đã kiểm tra và rollback fixture. Browser/session/email/upload/ZIP thực còn chờ.
Không đánh dấu nghiệm thu trọn vẹn. Lịch xóa tự động 30 ngày bị automatic approval review từ chối, chưa bật.
Chi tiết [bàn giao admin](admin-implementation.md), [SQL pending](operations/cms-retention-pending.sql).
Chưa commit/push/deploy/DNS; server local mới ở cổng 3000.

11/12/2026: thiết kế lại giao diện admin cho người dùng 40–50 tuổi: chữ chính 17px,
ô nhập/nút cao 52px, form Thêm/Sửa chia bước đánh số, “Slug” đổi thành “Đường dẫn trên web”
kèm giải thích, “Thứ tự hiển thị” kèm hướng dẫn, SEO thu gọn trong mục nâng cao không bắt buộc,
thanh Lưu dính đáy form, sidebar 19 mục gom 3 nhóm (Xem nhanh / Nội dung / Cài đặt),
Tổng quan có trạng thái trống, nút chọn file tiếng Việt, menu mobile đóng bằng Escape.
Chỉ đổi giao diện và nhãn; không đổi dữ liệu, logic lưu/xóa/xuất bản, quyền hay trang public.
Đã kiểm tra bằng tài khoản admin thật và nghiệm thu (xem mục 12/12/2026 bên dưới).

12/12/2026: chủ dự án chọn phương án B cho admin. Menu: Xem nhanh/Nội dung luôn mở, Cài đặt
thu gọn ghim đáy; Tổng quan có 3 thẻ hành động, ô số liệu gọn, 2 ô cần chú ý; chữ chính 18px,
chữ phụ từ 16px. Thêm trường Tags cho form bài viết (B1). Đạt: TypeScript, 8 test CMS, build;
bố cục mẫu (CSS thật, dữ liệu giả lập trong trình duyệt) ở 1366×650 và 360×740 không tràn ngang.
Đã kiểm với tài khoản admin thật (12/12): 1366×650 và 360px không tràn ngang, Escape đóng menu,
form danh mục; tag bài viết lưu/giữ/bỏ đúng, bản xem trước mở được (bài và tag thử đã vào thùng rác).
Chưa kiểm: 1440×900, trang public của bài có tag (không xuất bản bài thử); chủ dự án đã nghiệm thu giao diện bằng ảnh.
Đã sửa lỗi có từ trước: mở form bằng `?new=1`/`?edit=` rồi lưu thì form hiện lại (đã thử lưu và hủy).
Giới hạn B1: database chỉ kiểm tra/gỡ tag cho sản phẩm; trang `/tag/` chỉ liệt kê sản phẩm.

- Bản UI mới: header/footer responsive, trang chủ, catalog và danh mục con,
  chi tiết sản phẩm, tin tức/bài, giới thiệu, liên hệ, trang 404/lỗi tải.
- Tìm tên sản phẩm có/không dấu, phân trang catalog, trạng thái không có kết quả.
- Chuẩn bị next-intl tiếng Việt cho giao diện công khai, chưa bật tiếng Anh.
- Lấy logo và ảnh thật từ nguồn; snapshot UI có 8 nhóm chính, 40 sản phẩm, 8 bài và 54 ảnh.
- Hiện lấy nội dung từ nguồn công khai. Người dùng dự kiến có tài khoản admin web cũ vào sáng 02/11/2026; chưa nhận hoặc kiểm tra tài khoản. Chưa chuyển toàn bộ website.
- Kết nối Supabase TonPhucWeb; admin đã cấp quyền; không thay schema hoặc nhập catalog vào DB trong đợt UI.
- Đồng bộ khung trang bài/chuyên mục cũ và form admin; giữ CRUD bài hiện có.

## Bằng chứng kiểm tra UI

02/11/2026: slider 5 banner gốc đã thay hero theo quyết định mới; tiêu đề/nút nằm dưới ảnh,
ảnh cửa hàng vẫn ở phần giới thiệu. Embla stable 8.6.0, desktop fade/mobile kéo ngang,
autoplay 6 giây, play/pause, chấm chọn, vòng lặp và phím mũi tên; focus không ở lại slide ẩn.
Đã xem desktop/mobile 360px, thử điều khiển và kéo mobile 1→2, không tràn ngang;
console browser production không có error/warn trong lượt kiểm tra. Có xử lý reduced-motion,
chưa mô phỏng preference này qua browser tool. Không thay Supabase hoặc thêm quản trị banner.
TypeScript, build production, 5 unit SEO, 64 route và 10 integration SEO đã đạt;
đối chiếu 5 title/href từ JSON, 3 đích route và 5 ảnh tối ưu đều thành công.
Ảnh gốc tổng 5.126.720 byte; WebP width1200 quality85 tổng 676.758 byte trong phép đo local,
không phải số đo Core Web Vitals/Lighthouse. Chi tiết nguồn: `public-content.md`.
Đã deploy slider READY `dpl_7GA7XYvMBSxB1BsZ4YXmZpsV6QeG`, alias Vercel giữ nguyên;
10 kiểm tra SEO remote và kiểm tra 5 slide/ảnh tối ưu đạt. Browser remote Next/chấm chọn hoạt động,
desktop/mobile không tràn ngang, không có console error/warn trong lượt kiểm tra.
URL mới truy cập HTTP200 không xác thực; CLI báo protection trống. Không thay cài đặt này trong đợt slider;
noindex vẫn giữ. Các ghi nhận bảo vệ đăng nhập bên dưới thuộc các bản deploy trước.

02/11/2026: bỏ thẻ gas R134a/Floron nổi trên hero theo phản hồi, bỏ CSS của thẻ và mở rộng ảnh cửa hàng.
TypeScript và build production đạt; screenshot desktop/mobile 360px đã xem, không tràn ngang và không còn thẻ nổi.
Đã cập nhật Vercel READY `dpl_GyPY5enrx1ETJXsqLijx5jc3TaQz`, alias giữ nguyên;
HTML remote xác nhận bỏ thẻ nổi, giữ ảnh cửa hàng/6 thẻ sản phẩm phía dưới và noindex.

- Build production sạch thành công, không còn cảnh báo import JSON.
- TypeScript noEmit thành công.
- `scripts/check-ui.mjs`: vượt 64 kiểm tra route/tiêu đề, thêm search R32, empty search, trang 2 và ảnh bìa local.
- Browser: đã đi từ homepage sang catalog, tìm R32 và mở chi tiết; menu mobile mở được và Escape đóng/focus lại.
- Đã xem screenshot desktop 1440, tablet 768, mobile 360; các viewport đo không tràn ngang toàn trang.
- Kiểm tra console browser ở cuối luồng không có error/warn.
- Lỗi cache khi có tiến trình dev cũ ghi chung .next đã được xử lý bằng dừng đúng tiến trình/build sạch;
  kiểm tra route sau đó chạy trên bản production local.
- Chưa đăng nhập bằng mật khẩu thật hoặc upload ảnh bằng phiên admin trong đợt UI này.

## Bằng chứng Supabase đã có từ bước setup

- REST đọc chuyên mục/join bài thành công; khách bị chặn tạo bài/upload.
- Transaction SQL với claim mô phỏng: user thường không đọc nháp/ghi bài;
  admin đọc nháp và CRUD được; dữ liệu kiểm tra rollback.
- Lần setup có 4 chuyên mục và 0 bài; đây là số lượng lịch sử, cần truy vấn lại khi cần trạng thái mới.

## Bản xem trước

02/11/2026: đã deploy Vercel theo yêu cầu. Build production, TypeScript và 5 unit checks SEO đã đạt.
Đã thêm `.vercelignore` và bỏ qua `.vercel/` trong Git. Connector tạo project bị 403;
CLI đã đăng nhập và tạo `congchien/tonphucweb`, cấu hình Next.js/Node 22 cùng 5 biến môi trường public/noindex.
Người dùng đã xác nhận riêng deployment Production đầu tiên. Sau sửa lockfile thiếu optional SWC helper,
deployment `dpl_FCzdWns596DQo1Zm9sn2Tmv9VfV8` đã READY, build 48 giây:
https://tonphucweb-kmt2ap166-congchien.vercel.app (alias https://tonphucweb-congchien.vercel.app).
10 kiểm tra SEO và 64 route UI remote đạt, gồm search/empty/pagination; ảnh bìa local cũng được kiểm tra tồn tại.
Runtime logs không có level:error trong cửa sổ kiểm tra 5 phút.
Giữ Vercel Authentication; browser remote chưa qua màn hình login, chưa kiểm tra visual remote hoặc phiên admin thật.
Audit dependency có Next.js critical và PostCSS gián tiếp high; cần xử lý trước mở công khai, chưa nâng major.
Chi tiết [triển khai Vercel](vercel-deploy.md). Giữ noindex và chưa thay DNS.
Đã kết nối GitHub `Chienhandsome/TonPhucWeb` sau khi người dùng cấp quyền App Vercel;
API xác nhận đúng repo và nhánh Production `main`. Từ lần push tiếp theo dùng auto-deploy Git;
chưa kiểm chứng một push thực tế, chưa commit/push các thay đổi local thay người dùng.

Bản xem trước local tại http://127.0.0.1:3000 để người dùng duyệt; sau điều chỉnh nav/intro đang chạy dev server.
Đã có bản duyệt Vercel nêu trên; chưa chuyển DNS hoặc hủy web cũ. UI hiện là bản chờ phản hồi,
không ghi nhận màu/font/bố cục đã được người dùng duyệt chỉ vì build/test thành công.

Điều chỉnh theo yêu cầu mới: bỏ intro nền nhạt ở Giới thiệu/Sản phẩm/Tin tức/Liên hệ,
và các trang danh mục/nhóm con sản phẩm (02/11/2026); giữ h1 theo đúng tên danh mục nhưng ẩn trực quan.
Thêm điểm nhấn đỏ/vàng cho nav, hotline, banner và liên hệ; header sticky khi cuộn,
đồng bộ xanh ngọc sang xanh dương thương hiệu `#09539a` theo phản hồi tiếp theo.
menu mobile cuộn riêng khi màn hình thấp. Bản local chờ duyệt, chưa deploy thay đổi này.
Build và kiểm tra diff đạt; browser 1440px/360px xác nhận header top=0 sau cuộn,
không tràn ngang, menu mobile mở/đóng bằng Escape. Ảnh QA tại `artifacts/brand-nav/`.
bỏ nút danh mục và nhãn địa điểm bên phải nav; giữ h1 ẩn cho khả năng truy cập.
Footer đã có liên kết sitemap XML và bản đồ Google Maps từ mã nhúng nguồn cũ, kèm nút chỉ đường.
Đã kiểm tra map tải trên desktop, layout một cột ở mobile 360px không tràn ngang; TypeScript thành công.
Đã thêm hai nút nổi Gọi điện/Zalo trên trang công khai, ẩn ở admin; kiểm tra link/kích thước và mobile 360px.
Animation hero/scroll reveal mới ở mức đề xuất trong design-system.md, chưa áp dụng cho trang chủ.

## SEO/AIO kỹ thuật đã hoàn thành

- Metadata riêng, canonical phân trang, Open Graph/Twitter card và ảnh thương hiệu 1200×630.
- Robots/noindex: local/preview mặc định noindex; admin noindex/nofollow; search và danh mục rỗng noindex.
- Sitemap bỏ URL rỗng, query và admin; dùng cùng origin với canonical.
- JSON-LD LocalBusiness/WebSite/Product/Article/BreadcrumbList theo dữ liệu hiện có, không bịa giá/review/ngày đăng.
- Cấu hình tùy chọn mã xác minh Google/Bing; chưa xác minh hoặc gửi sitemap ra ngoài.
- 5 unit checks thành công; production build thành công; integration vượt 10 trang SEO, robots/sitemap/ảnh,
  và 64 route UI trên cổng kiểm tra 3100. Đã xem ảnh chia sẻ thực tế.
- Tách output dev `.next-dev` và production `.next` để sửa lỗi hai server ghi đè cache.
- Bản xem trước vẫn ở cổng 3000, chưa mở index hoặc deploy. Chi tiết [SEO/AIO](seo-aio.md).
- Chưa có xác thực Rich Results từ ngoài hoặc số đo Core Web Vitals trên domain thật; nội dung gốc/migration vẫn còn thiếu.

Catalog local chưa sửa được từ /admin. Đọc [nguồn dữ liệu UI](public-content.md) trước khi tiếp tục.

## Việc tiếp theo

03/11/2026: đã lưu [đặc tả admin bản (2)](admin-spec.md) và lập
[kế hoạch triển khai admin](admin-plan.md) gồm Mốc 0–8, tách chuyển dữ liệu/phát hành.
Đã đối chiếu code/schema local và đồ thị Graphify; chưa kiểm tra remote, chưa đổi schema/code admin,
chưa import/deploy. Bước đầu là inventory chỉ đọc và thiết kế mô hình dữ liệu.

02/11/2026: banner bỏ hai nút mũi tên và nút tự chuyển theo yêu cầu mới;
giữ chấm chọn ở giữa và mặc định autoplay 6 giây, tạm dừng khi hover/focus,
tự tiếp tục sau tương tác; vẫn tôn trọng tùy chọn giảm chuyển động.
TypeScript/build đạt; browser xác nhận không còn nút mũi tên/playback, slide tự đổi,
5 chấm căn giữa và mobile 360px không tràn ngang. Ảnh `artifacts/brand-nav/banner-dots-only*.jpg`.

### Đợt tăng độ dễ đọc — 02/11/2026

Đã sửa local theo brief phản hồi của chủ shop: chữ chính 16–17px, tên sản phẩm
18px desktop/16px mobile, nhãn phụ từ 13px; chữ phụ và màu nhấn đậm hơn.
Giữ banner slider hiện tại, đưa dải liên hệ ngay sau sản phẩm; thu gọn giới thiệu/tin tức.
Footer bỏ mô tả dang dở, sửa khoảng trắng bản quyền. Mobile dùng thẻ sản phẩm nằm ngang
và thanh gọi/Zalo có nhãn; thanh tự ẩn khi có liên kết/nút nội dung đi vào vùng nó chiếm.

TypeScript, production build và 64 route checks/search/empty/pagination đạt.
Đã xem 7 trang ở 1440px và 360px, thử menu mobile/Escape và catalog → chi tiết thật.
Không phát hiện tràn ngang; phép đo chữ/màu DOM không phát hiện lỗi trong mẫu kiểm tra,
không phải chứng nhận WCAG toàn diện. Ảnh trước/sau và giới hạn kiểm tra nằm trong
[báo cáo readability](../artifacts/readability/README.md).
Chưa được chủ shop duyệt; không commit/push/deploy, không đổi dữ liệu/SEO/admin/DNS.

Đã tạo bản đồ Graphify ngày 02/11/2026 trong `graphify-out/`: quét 173 tệp,
1.076 nút, 1.563 quan hệ và 62 nhóm. Mở `graph.html` để xem, đọc `GRAPH_REPORT.md`
và `GRAPH_HEALTH.txt` để biết giới hạn. Không đọc `.env.local` hoặc truy vấn Supabase.
Không còn endpoint thiếu; đồ thị vô hướng gộp 89 quan hệ cùng cặp nút và có 2 self-loop;
`extraction.json` giữ dữ liệu trích xuất gốc. Token usage không được công cụ agent cung cấp.
Đây là snapshot phục vụ tra cứu; dùng `$graphify . --update` sau thay đổi, không coi graph là yêu cầu sản phẩm.

1. Nhận phản hồi bản UI và chốt phạm vi quản trị còn chờ trong product.md.
2. Khi có admin web cũ, kiểm tra khả năng liệt kê/xuất nội dung và ảnh; đối chiếu snapshot public với toàn bộ sản phẩm/bài/danh mục, ngày đăng/metadata. Chưa giả định tài khoản admin cho phép xuất database. Xác minh thông tin liên hệ.
3. Chốt schema sản phẩm/danh mục nhiều cấp/bản dịch và cách quản trị, rồi mới chuyển dữ liệu hàng loạt.
4. Hoàn thiện quản trị, kiểm thử CRUD/upload bằng tài khoản thực.
5. Chốt URL mapping/redirect và metadata/ngày đăng gốc; xác thực schema, hiệu năng và Search Console/Bing trên bản phát hành.
6. Preview được duyệt mới chuẩn bị chuyển DNS theo kế hoạch.

## Quy tắc cập nhật

Quyết định nghiệp vụ → product.md; code/schema/luồng dữ liệu → architecture.md;
mốc công việc và bằng chứng → file này; cách chạy/env → README và tài liệu setup.
Không chép secret, mật khẩu hoặc toàn bộ hội thoại vào tài liệu.

## 20/12/2026 — đổi bộ icon

Thay `lucide-react` bằng icon flat-color-icons (`components/FlatIcons.tsx`, 40 SVG nhúng trong code, giấy phép MIT/Good Boy). Đã chạy tsc, build và xem một số trang công khai, admin tổng quan và danh sách sản phẩm. Chưa xem hết màn hình admin; icon chờ người dùng duyệt.
