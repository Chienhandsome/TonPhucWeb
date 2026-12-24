import PageIntro from '@/components/PageIntro';
import {getSiteInfo} from '@/lib/cms/site';
import {pageMetadata} from '@/lib/seo';

export const metadata = pageMetadata({title: 'Chính sách bảo mật', description: 'Tôn Phúc thu thập thông tin gì trên website, dùng vào việc gì, lưu bao lâu và cách yêu cầu xóa.', path: '/chinh-sach-bao-mat'});

// Nội dung mô tả đúng cách website đang hoạt động; đổi cách lưu dữ liệu thì phải sửa trang này.
export default async function PrivacyPage() {
  const {contact} = await getSiteInfo();
  return <><PageIntro eyebrow="THÔNG TIN" title="Chính sách bảo mật"/><section className="section container"><div className="prose-content privacy-content">
    <p>Trang này cho biết website của {contact.name} thu thập thông tin gì, dùng vào việc gì và lưu trong bao lâu. Cập nhật ngày 24/12/2026.</p>
    <h2>Khi bạn để lại số điện thoại</h2>
    <p>Website lưu tên, số điện thoại, nội dung bạn nhập và trang bạn đang xem. Thông tin này chỉ dùng để cửa hàng gọi lại tư vấn, được gửi tới email của người phụ trách tại cửa hàng. Dữ liệu trên website tự xóa sau 90 ngày.</p>
    <h2>Khi bạn trò chuyện với Bé Ga Lạnh</h2>
    <p>Bé Ga Lạnh là trợ lý tự động. Câu hỏi của bạn được gửi tới dịch vụ AI Gemini của Google để soạn câu trả lời. Google có thể dùng nội dung này để cải thiện sản phẩm của họ, và người kiểm duyệt của Google có thể đọc. Website không lưu nội dung trò chuyện trên máy chủ; cuộc trò chuyện chỉ nằm trong tab trình duyệt của bạn. Bạn không nên nhập số điện thoại, địa chỉ nhà hay thông tin riêng tư vào khung trò chuyện, hãy dùng nút “Để lại số điện thoại”.</p>
    <h2>Chống gửi hàng loạt và thống kê</h2>
    <p>Để chặn việc gửi hàng loạt, website lưu một mã được tạo từ địa chỉ mạng của bạn, không lưu địa chỉ gốc. Website cũng đếm số lượt xem trang và số lượt bấm nút Gọi, Zalo. Đây chỉ là số tổng, không gắn với từng người và không dùng cookie theo dõi.</p>
    <h2>Dịch vụ của bên khác</h2>
    <p>Dữ liệu website được lưu trên dịch vụ Supabase. Bản đồ ở cuối trang do Google Maps cung cấp. Khi bạn bấm nút Zalo, cuộc trò chuyện diễn ra trên Zalo theo chính sách của họ.</p>
    <h2>Xem, sửa hoặc xóa thông tin</h2>
    <p>Bạn có thể yêu cầu xem, sửa hoặc xóa thông tin đã để lại bất cứ lúc nào: gọi <a href={`tel:${contact.phone}`}>{contact.phoneDisplay}</a> hoặc gửi email tới <a href={`mailto:${contact.email}`}>{contact.email}</a>.</p>
  </div></section></>;
}
