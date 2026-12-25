# Sản phẩm và quyết định

Cập nhật: 23/12/2026. Phân biệt yêu cầu đã chốt với đề xuất/chưa quyết định.

## Mục tiêu đã chốt

Thay website Gas Lạnh Tôn Phúc bằng UI đẹp hơn, giữ nguyên nội dung thật.
Khách tìm sản phẩm, đọc thông tin và liên hệ tư vấn; người quản trị tự cập nhật nội dung.
Người dùng đã đồng ý quy trình kiểm kê → thiết kế mẫu → chuyển nội dung → kiểm thử → chuyển tên miền.

| Hạng mục | Quyết định / trạng thái |
| --- | --- |
| UI | Thiết kế lại; không cần sao chép từng pixel giao diện cũ |
| Banner trang chủ | Đã chốt 02/11/2026: slider 5 banner nguồn thay hero; caption riêng, responsive, autoplay có điều khiển. Cấu hình local, chưa mở rộng quản trị banner |
| Nội dung | Giữ nội dung thật; không thay bằng bài do AI tự viết |
| Chuyển đổi | Sản phẩm, danh mục nhiều cấp, tin tức, giới thiệu, liên hệ; tổng số cần kiểm kê |
| Nguồn dữ liệu | Hiện dùng website công khai. Người dùng dự kiến xin được tài khoản admin web cũ vào sáng 02/11/2026; chưa nhận/kiểm tra quyền truy cập, chưa xác nhận có thể xuất database/ảnh |
| Giao dịch | Website giới thiệu và nhận liên hệ; không có giỏ hàng/thanh toán theo phạm vi hiện tại |
| Admin | Đã có quản trị bài/chuyên mục/ảnh; chưa thêm quản trị catalog sản phẩm/banner/liên hệ, phạm vi mở rộng còn chờ trả lời |
| Ngôn ngữ | Đã chốt: chuẩn bị Việt–Anh từ đầu với next-intl, ra mắt tiếng Việt trước; bật tiếng Anh khi bản dịch được duyệt |
| URL/SEO | Ưu tiên giữ URL cũ; mapping và 301 cho URL đổi chưa triển khai đầy đủ |
| Supabase | Đã chọn và kết nối project TonPhucWeb |
| Tên miền web mới | Người dùng chốt 24/12/2026: Google index web mới ở `tonphuc.id.vn`. `tonphuc.com` vẫn chạy web cũ, chưa quyết định chuyển hướng |
| Hosting mới | Đã deploy bản duyệt trên Vercel `congchien/tonphucweb` ngày 02/11/2026, Production đầu tiên được xác nhận riêng; giữ authentication/noindex, chưa nối domain thật |
| Lên sóng | Duyệt nội dung và preview trước khi chuyển DNS; chưa hủy hosting cũ |

## Bảo toàn nội dung

- Mỗi bản ghi chuyển có URL nguồn, loại nội dung, nội dung đầy đủ, ảnh và trạng thái đối chiếu.
- Giữ tiêu đề, nội dung, thông số và ảnh; đổi bố cục hiển thị. Cần biên tập thì ghi rõ và hỏi theo tình huống.
- Không suy luận thông số từ tên sản phẩm, tự thêm giá hoặc cam kết kinh doanh.
- Dữ liệu chưa xác minh không được trình bày như thông tin đã duyệt.
- 11 tiêu đề seed là dữ liệu mẫu lịch sử. 154 URL phát hiện không tương đương 154 bài/sản phẩm.
- Thu thập ảnh/file gốc về nơi lưu trữ mới; HTML mẫu không thay thế backup đầy đủ.

## Hướng UI đề xuất, chưa duyệt

Phong cách doanh nghiệp ngành lạnh: nền sáng, chữ dễ đọc, ảnh sản phẩm rõ, điều hướng danh mục thuận tiện,
hotline/Zalo dễ thao tác trên điện thoại. Màu cuối cùng theo logo thật và bản mẫu được duyệt.
Luồng mẫu ưu tiên: trang chủ → danh mục → chi tiết sản phẩm, kèm một bài thật.
Chi tiết trong [kế hoạch UI và chuyển đổi](redesign-plan.md).
Quy tắc triển khai dùng chung nằm trong [quy chuẩn UI](design-system.md); các giá trị đề xuất chưa phải thiết kế đã duyệt.

## Quyết định đa ngôn ngữ — đã chốt 01/11/2026

- Đã tích hợp `next-intl` cho giao diện công khai tiếng Việt trong đợt UI; chưa bật tiếng Anh.
- Tách chữ giao diện khỏi component ngay khi làm UI mới, trước mắt hoàn thiện bộ tiếng Việt.
- Thiết kế dữ liệu có khả năng lưu bản dịch sản phẩm/bài viết trước khi nhập hàng loạt; chưa chốt schema cụ thể.
- Giữ URL tiếng Việt hiện có khi có thể; bản tiếng Anh dự kiến dưới `/en/...`.
- Chỉ bật ngôn ngữ tiếng Anh khi có bản dịch nội dung đã duyệt. Không tạo trang tiếng Anh rỗng hoặc tự xuất bản bản dịch máy.
- Admin dùng tiếng Việt ở giai đoạn đầu; dịch admin có thể làm sau.
- Thư viện quản lý giao diện không thay thế việc lưu và kiểm duyệt bản dịch nội dung trong database.

## Phạm vi admin đã chốt — 03/11/2026

Theo [đặc tả admin bản (2)](admin-spec.md), quản lý đầy đủ sản phẩm/danh mục/tags,
bài viết, trang tĩnh, banner/ảnh hệ thống, thư viện ảnh, công ty/liên kết, SEO/redirect,
tài khoản, thùng rác/phiên bản/nhật ký, nhập/xuất và sao lưu đầy đủ.
Mục 18 đặc tả ưu tiên các câu cũ mâu thuẫn: nháp chỉ cần tiêu đề; cấp 2 sản phẩm không bắt buộc;
giá thật tùy chọn và trạng thái kho có, số lượng tồn kho không có; ảnh mới trên Supabase Storage.
Chuyển dữ liệu cũ là đợt riêng. [Kế hoạch triển khai](admin-plan.md) chưa phải phần đã hoàn thành.

## Quyết định bổ sung — 23/12/2026

Người dùng đã chốt; **đã triển khai trong code local ngày 23/12/2026, chưa deploy, chưa chạy migration** (xem [các bước bật](operations/go-live-2026-12-23.md)). Mục này ưu tiên hơn câu cũ trái ngược, kể cả trong đặc tả admin.

| Hạng mục | Quyết định |
| --- | --- |
| Báo khách mới từ chatbox | Gửi email. Admin có một ô nhập các email nhận tin; không cố định địa chỉ trong code |
| Dữ liệu khách để lại | Lưu 90 ngày rồi tự xóa vĩnh viễn; form ghi rõ thời hạn, có trang chính sách riêng |
| Sản phẩm chưa có mô tả | Tạm ẩn, hiện lại khi có mô tả. Ngày 23/12/2026 có 78/179 sản phẩm không có mô tả ngắn lẫn khối nội dung nào |
| Giá | Luôn để "Liên hệ", không hiển thị giá |
| Nổi bật ở trang chủ | Chỉ lấy sản phẩm ga lạnh được đánh dấu nổi bật |
| Ngày đăng bài | Bài mới tự điền ngày xuất bản lần đầu; bài cũ để trống tới khi có ngày gốc |
| Tin tức | Một danh sách, không chia chuyên mục, có phân trang |
| Tag | Chỉ dùng cho sản phẩm; bỏ khỏi form bài viết |
| Giao diện | Chốt màu, font, logo hiện tại; giữ nguyên cỡ chữ. Bổ sung 25/12/2026: nền xanh nhạt `#edf4fc` cho toàn bộ trang công khai, thẻ nội dung nền trắng |
| Web cũ | Giữ hosting tới khi hết hạn |
| Theo dõi sau lên sóng | Lượt truy cập, lượt bấm Gọi/Zalo, cảnh báo web lỗi, Google Search Console |
| Chatbox AI | Chỉ dùng gói Gemini miễn phí; hết lượt thì mời khách gọi, nhắn Zalo hoặc để lại số |

Animation: chốt gói nhẹ (hiện dần khi cuộn, banner trượt chữ, thẻ nhấc nhẹ, linh vật vẫy chào một lần).

Chờ người dùng duyệt, đã chọn tạm trong code: gửi email bằng Gmail của cửa hàng (SMTP); tự đếm truy cập trong database,
không cookie; địa chỉ của sản phẩm đang ẩn chuyển tạm (307) về nhóm hàng.

Trang `/chinh-sach-bao-mat`: người dùng duyệt ngày 24/12/2026, kèm câu Google có thể dùng và đọc nội dung chat (gói Gemini miễn phí).

Còn mở: [điều khoản Gemini](https://aistudio.google.com/docs/terms) không cho dùng ở web mà người dưới 18 tuổi dễ truy cập, ghi dịch vụ không dành cho người tiêu dùng,
và đòi gói trả phí nếu phục vụ khách châu Âu; cần quyết trước khi mở chatbox cho khách. Ai giữ quyền DNS của tonphuc.com; ngày hosting cũ hết hạn; ai cung cấp mô tả cho 78 sản phẩm.

## Điều kiện hoàn thành

- Đủ nội dung đã đối chiếu, ảnh và thông tin thật; thay các placeholder trước khi lên sóng.
- Luồng xem sản phẩm, đọc tin, điều hướng và liên hệ chạy trên desktop/mobile.
- Admin đăng nhập, tạo/sửa/nháp/xuất bản và upload ảnh được bằng tài khoản thật.
- Kiểm tra quyền, URL trực tiếp, URL cũ/301/404, metadata, sitemap và canonical.
- Preview được duyệt, có backup/phương án quay lại và kiểm tra sau chuyển tên miền.
