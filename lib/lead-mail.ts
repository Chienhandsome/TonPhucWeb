// Hàm thuần: nội dung email báo khách mới và kiểm danh sách email nhận tin.
export type LeadMail = { name: string; phone: string; message: string; path: string | null };

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

export function leadEmail(lead: LeadMail, siteUrl = "https://tonphuc.com", now = new Date()) {
  const time = now.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
  return {
    subject: `Khách mới: ${oneLine(lead.name)} - ${lead.phone}`,
    text: [
      "Có khách vừa để lại thông tin trên website.",
      "",
      `Tên: ${oneLine(lead.name)}`,
      `Số điện thoại: ${lead.phone}`,
      `Cần tư vấn: ${lead.message}`,
      ...(lead.path ? [`Đang xem trang: ${siteUrl}${lead.path}`] : []),
      `Lúc: ${time}`,
      "",
      "Gọi xong, vào trang quản trị, mục “Khách để lại thông tin”, bấm “Đánh dấu đã liên hệ”.",
      "Hãy xóa email này khi không còn cần, vì thông tin khách chỉ được lưu 90 ngày.",
    ].join("\n"),
  };
}

/** Tách ô nhập (xuống dòng, dấu phẩy, chấm phẩy) thành danh sách email không trùng. */
export function parseEmails(value: string): { emails: string[]; invalid: string[] } {
  const parts = Array.from(new Set(value.split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean)));
  const ok = (v: string) => v.length <= 200 && /^[^\s@<>"']+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v);
  return { emails: parts.filter(ok), invalid: parts.filter((v) => !ok(v)) };
}
