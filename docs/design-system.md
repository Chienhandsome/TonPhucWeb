# Quy chuẩn UI — TonPhucWeb

Cập nhật: 01/11/2026. **Bản định hướng để triển khai mẫu, chưa phải thiết kế đã duyệt.**
Tài liệu này dùng chung cho các AI coding. Quyết định sản phẩm xem [product.md](product.md);
kiến trúc thực tế xem [architecture.md](architecture.md).

## Yêu cầu đã chốt

Điều chỉnh theo người dùng: bỏ khối intro nền nhạt (breadcrumb, eyebrow, tiêu đề lớn)
ở bốn trang `/gioi-thieu`, `/san-pham`, `/tin-tuc`, `/lien-he`. Giữ h1 chỉ cho trình đọc màn hình.
25/12/2026: bỏ thanh trên cùng (giới thiệu ngắn và Zalo) trên mọi màn hình vì trùng thông tin; Zalo vẫn có ở cụm nút nổi và chân trang.
25/12/2026 — **đã chốt**: nền xanh nhạt `--accent-light` (`#edf4fc`) cho toàn bộ trang công khai, đặt ở `app/page-background.css`. Thẻ và khung nội dung giữ nền trắng
(sản phẩm, danh mục, tin tức, bộ lọc, ghé cửa hàng); không chia dải nền trắng/xám giữa các phần. Admin giữ nền riêng.
Bộ lọc ở trang sản phẩm (danh mục bên trái và ô lọc gas): giữ nội dung cũ, đặt trên khung trắng nổi có bóng nhẹ (`app/catalog-filter.css`).
Cùng ngày: riêng `/gioi-thieu` có lại tiêu đề lớn theo mẫu người dùng đã duyệt: mở đầu kèm ảnh cửa hàng, hai điểm mạnh "20+ năm" và "Miễn phí" nằm ngay trong banner,
tuyến khu vực phục vụ (miền Trung – TP.HCM – mũi Cà Mau), năm nhóm hàng, ba đoạn giới thiệu, ghé cửa hàng. Mỗi thông tin chỉ nêu một lần.
`/lien-he` làm cùng phong cách (người dùng đã xem và góp ý): tiêu đề và email bên trái, ô Gọi xanh đậm và ô Zalo trắng với số thật to bên phải, rồi ảnh cửa hàng kèm địa chỉ và chỉ đường. Không lặp bản đồ vì chân trang đã có.
Hai trang này theo một tông xanh (người dùng phản hồi nhiều màu bị rối): không dùng mảng vàng/đỏ/xanh đen lớn; đỏ chỉ cho nút chính và điểm cửa hàng trên tuyến khu vực.
Phông Anton (`lib/display-font.ts`, tự lưu trên web) chỉ dùng cho tiêu đề lớn, hai điểm mạnh và số điện thoại ở hai trang này; chữ nội dung giữ phông cũ. Icon nét đơn ở `components/LineIcons.tsx`.
Thanh nav chỉ giữ các liên kết trang; bỏ nút danh mục sản phẩm và nhãn địa điểm bên phải.
Trang danh mục/nhóm con sản phẩm cũng bỏ khối intro theo yêu cầu 02/11/2026;
giữ h1 ẩn theo đúng tên danh mục. Trang chi tiết giữ điều hướng hiện tại.
02/11/2026: bổ sung điểm nhấn đỏ/vàng theo yêu cầu, nav xanh với mục đang chọn đỏ
và gạch vàng, nút banner/hotline/gọi màu đỏ, nút liên hệ trong dải tư vấn màu vàng.
Token bản mẫu: đỏ `#b51e25`, vàng `#ffdf45`, xanh `#09539a`; chưa phải bộ nhận diện cuối cùng.
Theo phản hồi tiếp theo, thay xanh ngọc bằng xanh dương `#09539a` cho token accent
(dải tư vấn, danh mục đang chọn, liên kết/icon); nền accent nhạt `#edf4fc`.
Header bám trên khi cuộn (bao gồm menu và hotline); menu mobile có vùng cuộn riêng
để vẫn thao tác được trên màn hình thấp. Giữ cỡ chữ/tương phản của đợt readability.
Footer có bản đồ Google Maps: desktop đặt địa chỉ/nút chỉ đường bên trái, map bên phải;
mobile xếp dọc. Dùng mã nhúng đúng địa điểm lấy từ trang liên hệ web cũ, lưu trong `data/location.json`.
02/11/2026: người dùng chốt slider thay hero hai cột. Dùng đủ 5 banner nguồn, giữ tỷ lệ 1366×453,
khung rộng tối đa 1200px; caption/nút nằm dưới ảnh để không che chữ có sẵn. Ảnh cửa hàng giữ ở phần giới thiệu.
Embla 8.6.0 (React/Autoplay/Fade): desktop fade, mobile chuyển ngang để vuốt tự nhiên;
chu kỳ 6 giây, mặc định tự chuyển; theo yêu cầu mới bỏ nút trước/sau và play-pause,
chỉ giữ chấm chọn, vuốt và phím mũi tên. Tạm dừng khi focus/hover, tiếp tục khi rời;
mặc định không tự chạy nếu giảm chuyển động.
Không còn thẻ nổi “R134a · Floron” hoặc tọa độ trang trí của hero cũ.
12/12/2026 — admin (người dùng từ 40 tuổi): chọn phương án B “Bắt đầu từ đây”. Chữ chính 18px,
chữ phụ tối thiểu 16px, mục menu cao 48px có icon kèm chữ, nút từ 48px (trong form 52px);
Cài đặt thu gọn ghim đáy menu; một thẻ hành động tô xanh, không dùng đỏ cho hành động chính.
Đã nghiệm thu bằng ảnh chụp ngày 12/12/2026.

- Làm lại UI đẹp hơn, giữ nội dung thật và nhận diện Tôn Phúc.
- Website giới thiệu sản phẩm ngành lạnh và nhận liên hệ tư vấn; không có giỏ hàng/thanh toán.
- Chuẩn bị Việt–Anh bằng next-intl khi làm UI mới, ra mắt tiếng Việt trước.
- Tạo mẫu có dữ liệu thật để duyệt trước khi áp dụng diện rộng.

## Hướng thị giác đề xuất

Phong cách doanh nghiệp ngành lạnh: gọn, rõ ràng, đáng tin cậy qua thông tin thật và ảnh sản phẩm.
Ưu tiên khả năng tìm sản phẩm, đọc thông số và liên hệ; dùng khoảng trắng và phân cấp chữ để dẫn mắt.
Hạn chế hiệu ứng trang trí không phục vụ nội dung, nền chuyển màu dày đặc và quá nhiều khối bo tròn.
Không tự thêm số liệu thành tích, chứng nhận, logo đối tác, đánh giá khách hàng hoặc cam kết.

Đợt UI đã lấy được logo công khai tại `/source/b984c2f09e515e.png`; UI dùng ảnh này.
`public/logo.png` cũ vẫn là placeholder và không còn được dùng trong header. Chưa có file logo gốc chất lượng cao/bảng màu cuối cùng được xác nhận.
Không vẽ lại logo hoặc coi màu skeleton là nhận diện thương hiệu đã duyệt.

## Nền tảng thị giác

Các giá trị dưới đây là **mốc hiện có hoặc đề xuất cho bản mẫu**. Khi duyệt mẫu, cập nhật cả tài liệu
và token dùng chung; không tạo thêm bảng màu riêng cho từng trang.

| Nhóm | Mốc dùng cho bản mẫu | Trạng thái |
| --- | --- | --- |
| Màu chính | `brand.700` = `#0369a1`, đậm hơn `brand.800` = `#075985` | Đang có trong Tailwind, tạm dùng |
| Màu nhấn/nhạt | `brand.600` = `#0284c7`, `brand.50` = `#f0f9ff`, `brand.100` = `#e0f2fe` | Đang có, chưa chốt thương hiệu |
| Nền và chữ | Trang công khai: nền `#edf4fc`, thẻ trắng, chữ chính `#122c42` | Nền đã chốt 25/12/2026 |
| Font | System sans với hỗ trợ dấu tiếng Việt; giữ stack hiện tại trước | Đang có, chưa chọn font thương hiệu |
| Chữ nội dung | 16px, giãn dòng khoảng 1.6; nhãn phụ 14px khi phù hợp | Đề xuất |
| Tiêu đề trang | Khoảng 28–36px trên mobile, 36–48px desktop tùy độ dài | Đề xuất, kiểm tra bằng tiêu đề thật |
| Khoảng cách | Theo nhịp 4/8px; section khoảng 32–64px tùy màn hình | Đề xuất |
| Bo góc | Khoảng 8–12px cho input/card; dùng nhất quán | Đề xuất |
| Khung nội dung | Khoảng 1200px, lề 16px mobile, 24–32px desktop | Đề xuất; skeleton hiện `max-w-5xl` |

Bản UI đang triển khai thử dùng token CSS: ink `#122c42`, accent `#087b83`, nền hero `#f1f5f2`,
nền trắng; khung 1200px, lề 18px trên mobile. Token Tailwind `brand` cũ vẫn dùng ở admin.
Đây là bản để người dùng xem và duyệt, chưa được coi là nhận diện cuối cùng.

Mã token hiện tại ở `tailwind.config.js`, CSS toàn cục ở `app/globals.css`.
Khi triển khai, ưu tiên token có tên theo vai trò và component tái sử dụng; hạn chế rải mã màu trực tiếp trong JSX.
Kiểm tra tương phản chữ/nền của trạng thái thực tế; việc có token không đảm bảo mọi tổ hợp đều dễ đọc.

## Bố cục các mẫu trang

| Trang / khối | Yêu cầu cho bản mẫu |
| --- | --- |
| Header | Logo thật khi có, menu rõ, danh mục sản phẩm, tìm kiếm khi đã triển khai, hotline |
| Trang chủ | Giới thiệu/banner từ nguồn thật, nhóm sản phẩm, sản phẩm tiêu biểu, giới thiệu công ty, tin tức, liên hệ |
| Danh mục | Breadcrumb, tên danh mục, phân cấp cha/con, danh sách sản phẩm; phân trang khi có dữ liệu đủ |
| Chi tiết sản phẩm | Tên, ảnh/gallery nếu nguồn có, thông số và nội dung đầy đủ, liên hệ tư vấn, sản phẩm liên quan theo dữ liệu |
| Tin tức | Danh sách có ảnh/tiêu đề; trang chi tiết ưu tiên đọc bài dài và ảnh trong bài |
| Giới thiệu/liên hệ | Giữ thông tin đã đối chiếu; gọi điện, Zalo, chỉ đường dùng đích đã xác nhận |
| Footer | Thông tin doanh nghiệp và điều hướng thật; không đưa ghi chú kỹ thuật/README ra cho khách |
| Admin | Form rõ nhãn, trạng thái nháp/xuất bản dễ hiểu, thông báo lưu/upload và lỗi dễ xử lý |

Chỉ render điều khiển hoạt động được; không dựng ô tìm kiếm, bộ lọc hay nút chuyển ngôn ngữ chỉ để trang trông đầy đủ.
Trình tự section và lựa chọn sản phẩm tiêu biểu được điều chỉnh khi có đủ dữ liệu và duyệt mẫu.

## Component và trạng thái

- Dùng chung button, link, input/select/textarea, card sản phẩm/bài, breadcrumb và thông báo khi có nhu cầu lặp lại.
- Link dùng để điều hướng, button dùng cho hành động; icon cần tên dễ hiểu hoặc nhãn hỗ trợ đọc màn hình.
- Phân biệt default, hover, focus, disabled, loading, success và error theo component.
- Khi đang lưu/upload, hiển thị tiến trình và ngăn gửi lặp; giữ dữ liệu đã nhập nếu thao tác thất bại.
- Lỗi form gắn với trường liên quan, không chỉ đổi màu. Thao tác xóa phải có xác nhận phù hợp.
- Phân biệt không có dữ liệu, không tìm thấy kết quả và lỗi tải. Không dùng nội dung giả để che lỗi.
- Ảnh sản phẩm ưu tiên `object-contain` để không cắt nhãn/thông số; ảnh bài chọn crop theo nội dung thật.
- Dành kích thước/tỷ lệ cho ảnh để tránh nhảy bố cục; ảnh thiếu cần trạng thái trung thực.
- Không dùng màu hoặc vị trí làm dấu hiệu duy nhất để nhận biết trạng thái.

## Mobile và khả năng sử dụng

22/12/2026: ở màn hình ≤600px, cụm Gọi/Zalo/Hỏi AI là thanh ngang cố định ở đáy (nhãn 16px, nút cao 52px) để không che nội dung; desktop giữ cụm dọc góc phải. Mô tả hai nút nổi dưới đây là phương án cũ.

Đã có hai nút liên hệ nổi Gọi điện/Zalo, cố định góc phải dưới trên trang công khai; ẩn ở admin.
Desktop 54px, mobile 48px, có nhãn trợ năng, tooltip khi hover/focus và khoảng cách safe-area.
Không có rung/nhấp nháy tự động; hover nhấc nhẹ và tắt chuyển động khi người dùng chọn giảm chuyển động.

### Animation — 23/12/2026, bổ sung và thêm công tắc 25/12/2026

Toàn bộ nằm trong `app/motion.css`; không dùng thư viện animation. `globals.css` tắt hết khi khách chọn giảm chuyển động.

- Bật/tắt ở admin → Cài đặt → Banner và hiệu ứng (bản ghi `slider_settings`, các ô `motion*`; mặc định ở `lib/motion.ts`).
  Layout ghi nhóm đang bật vào `html[data-motion]`, công tắc tổng tắt thì là `off`. Hiệu ứng mới phải gắn vào một nhóm.
- Thêm 25/12/2026: form báo giá mở mượt và vẽ dấu tích khi gửi xong; ảnh sản phẩm phóng nhẹ khi rê chuột; hiện dần ở
  "Sản phẩm cùng loại", Giới thiệu và Tin tức.
- Tắt sẵn, chỉ chạy khi admin bật: ảnh banner phóng chậm 3% (có thể che chữ sát mép) và vòng sáng nút Gọi (2 lần, một lần mỗi phiên).

- Trang chủ: khối có `data-reveal` và từng thẻ trong `data-reveal-group` hiện dần, trượt 40px trong 0,8 giây, lệch 120ms, một lần
  (`RevealOnScroll`). Chỉ khối nằm dưới màn hình mới bị ẩn trước, và chỉ sau khi JS chạy.
- Banner: chữ và nút trượt vào từ trái 0,7 giây, cả slide đầu khi mở trang. Người dùng yêu cầu làm hiệu ứng rõ hơn 25/12/2026.
- Thẻ sản phẩm nhấc 8px, bóng đậm, ảnh phóng 8% khi rê chuột, nút lún nhẹ khi chạm; menu điện thoại và khung chat trượt mở 0,2 giây.
- Bé Ga Lạnh vẫy một lần khi bong bóng mời đầu tiên hiện. Không rung/nhấp nháy liên tục, không parallax;
  không thêm hiệu ứng xuất hiện ở trang danh mục và tìm kiếm.

- Thiết kế từ màn hình hẹp, kiểm tra ít nhất tại 360, 768 và 1440px; đây là kích thước QA mẫu, không ép số cột cố định.
- Không để toàn trang cuộn ngang; bảng thông số rộng có vùng cuộn riêng và dấu hiệu dễ nhận biết.
- Menu mobile mở/đóng được bằng bàn phím, có trạng thái rõ và không giữ focus trong vùng đã ẩn.
- Vùng chạm cho hành động chính hướng tới 44×44px; hotline/Zalo không che nội dung hoặc nút khác.
- Có focus nhìn thấy, nhãn form, alt ảnh phù hợp, thứ tự heading và thứ tự tab hợp lý.
- Kiểm tra dấu tiếng Việt, tiêu đề dài, ảnh lỗi và nội dung dài; không chỉ kiểm tra dữ liệu ngắn đẹp.
- Nếu có animation, dùng nhẹ và hỗ trợ giảm chuyển động; không cần thêm thư viện animation chỉ để trang sinh động.

## Đa ngôn ngữ

### Bản sửa dễ đọc theo feedback 02/11/2026 (chờ duyệt)

`app/readability.css` được nạp sau stylesheet hiện có để áp dụng cho UI công khai.
Chữ chính 16–17px, line-height 1.6–1.7; tên sản phẩm 18px desktop/16px mobile,
menu desktop 17px, nhãn phụ tối thiểu 13px. Chữ phụ dùng `#334155`, màu nhấn
ban đầu `#075e65`, đã đổi sang xanh thương hiệu `#09539a` theo phản hồi tiếp theo;
viền `#bbc9cd`. Các giá trị này là bản sửa chờ chủ shop duyệt.
Trang chủ ưu tiên banner → nhóm hàng → sản phẩm → liên hệ, rồi giới thiệu/tin tức thu gọn.
Mobile 360px dùng thẻ sản phẩm ngang một cột; gọi/Zalo thành thanh có nhãn ở đáy,
tạm ẩn khi liên kết/nút nội dung có thể bị che. Desktop giữ hai nút nổi dạng tròn.
Không áp dụng bộ cỡ chữ này cho form admin; không đổi nội dung và watermark ảnh.

- Khi làm UI mới, đưa chữ giao diện vào message của next-intl, không hardcode rải rác trong component.
- Bản dịch nội dung sản phẩm/bài viết thuộc mô hình dữ liệu, không đưa toàn bộ vào file message UI.
- Dùng layout linh hoạt khi bản dịch dài hơn; không ghép câu từ các mảnh dịch rời.
- Giữ URL tiếng Việt; tiếng Anh dự kiến `/en/...`. Không bật chuyển tiếng Anh trước khi nội dung sẵn sàng.
- Admin dùng tiếng Việt trước. Nhãn thương hiệu, mã gas và đơn vị kỹ thuật phải giữ chính xác.

## Cách triển khai và duyệt

1. Đối chiếu logo, nội dung và ảnh; đọc inventory, không coi ảnh/tiêu đề placeholder là tài nguyên chuẩn.
2. Dùng hướng dẫn UI phù hợp có sẵn trong môi trường; nếu dùng Sites thì giữ checkout/stack hiện tại theo phạm vi dự án. Việc chọn skill UI không tự thay đổi hosting đã định hướng.
3. Dựng luồng trang chủ → danh mục → chi tiết một sản phẩm thật, thêm một bài viết thật; bắt đầu từ header/footer và token chung.
4. Kiểm tra desktop/mobile, bàn phím, trạng thái lỗi/trống/loading và đường dẫn bằng trình duyệt khi có thể.
5. Trình bày mẫu để duyệt; ghi lại lựa chọn đã duyệt trong file này, rồi áp dụng cho các trang còn lại.

Icon dùng bộ flat-color-icons nhiều màu, chép những icon đang dùng vào `components/FlatIcons.tsx` (thay `lucide-react` từ 20/12/2026; trên nền đậm lọc thành màu trắng). Đợt UI dùng next-intl cho chữ giao diện công khai; không thêm thư viện component.
Chọn component theo nhu cầu thực tế của mẫu,
không cài chồng nhiều thư viện UI để giải quyết cùng một loại component.

## Đầu vào còn thiếu

- Logo gốc chất lượng cao và xác nhận màu thương hiệu.
- Website tham khảo hoặc phong cách cụ thể nếu người dùng có; không bắt buộc để bắt đầu bản mẫu.
- Ảnh và nội dung sản phẩm thật, thông tin liên hệ đã xác minh.
- Duyệt mẫu để chốt font, màu, khoảng cách và thành phần cuối cùng.
