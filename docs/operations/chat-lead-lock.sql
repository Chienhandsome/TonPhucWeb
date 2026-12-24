-- CHƯA CHẠY. Chạy SAU khi web mới đã lên và gửi thử thông tin khách thành công (docs/operations/go-live-2026-12-23.md).
-- Đóng đường gửi cũ để không ai gọi thẳng database nhằm né giới hạn. Web mới dùng chat_lead_create nên không ảnh hưởng.
revoke execute on function public.chat_submit_lead(text, text, text, text, text, text) from anon, authenticated;
