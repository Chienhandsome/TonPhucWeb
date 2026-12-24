// Hàm thuần: nội dung email báo khách mới và kiểm danh sách email nhận tin.
export type LeadMail = { name: string; phone: string; message: string; path: string | null; product?: string };

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
// Khách tự nhập tên và nội dung, nên phải thoát ký tự trước khi đưa vào HTML.
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function leadEmail(lead: LeadMail, siteUrl: string, now = new Date()) {
  const time = now.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
  const name = oneLine(lead.name);
  const product = lead.product ? oneLine(lead.product) : "";
  const page = lead.path ? siteUrl + lead.path : "";
  const zalo = `https://zalo.me/${lead.phone}`;
  const admin = `${siteUrl}/admin/khach-de-lai`;
  const rows: [string, string][] = [
    ["Tên", name],
    ["Số điện thoại", lead.phone],
    ...(product ? ([["Sản phẩm", product]] as [string, string][]) : []),
    ["Cần tư vấn", lead.message],
    ["Lúc", time],
  ];
  const note = "Gọi xong, bấm “Đánh dấu đã liên hệ” trong trang quản trị. Hãy xóa email này khi không còn cần, vì thông tin khách chỉ được lưu 90 ngày.";
  const button = (href: string, label: string, color: string) =>
    `<p style="margin:0 0 10px"><a href="${escapeHtml(href)}" style="display:block;padding:14px 18px;border-radius:6px;background:${color};color:#ffffff;font-size:17px;font-weight:bold;text-align:center;text-decoration:none">${escapeHtml(label)}</a></p>`;
  return {
    subject: product ? `Yêu cầu báo giá: ${product.length > 70 ? product.slice(0, 70).trimEnd() + "…" : product} - ${lead.phone}` : `Khách mới: ${name} - ${lead.phone}`,
    text: [
      "Có khách vừa để lại thông tin trên website.",
      "",
      ...rows.map(([label, value]) => `${label}: ${value}`),
      ...(page ? [`Trang khách đang xem: ${page}`] : []),
      "",
      `Gọi khách: ${lead.phone}`,
      `Nhắn Zalo (nếu số này có Zalo): ${zalo}`,
      `Mở trang quản trị: ${admin}`,
      "",
      note,
    ].join("\n"),
    html: `<!doctype html><html lang="vi"><body style="margin:0;padding:16px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1d2b36"><div style="max-width:520px;margin:0 auto"><p style="margin:0 0 12px">Có khách vừa để lại thông tin trên website.</p>${rows
      .map(([label, value]) => `<p style="margin:0 0 6px"><span style="color:#4a5a67">${label}:</span> <strong style="white-space:pre-line">${escapeHtml(value)}</strong></p>`)
      .join("")}${page ? `<p style="margin:0 0 6px"><a href="${escapeHtml(page)}" style="color:#09539a">Xem trang khách đang xem</a></p>` : ""}<div style="margin:20px 0">${button(`tel:${lead.phone}`, `Gọi khách ${lead.phone}`, "#2e7d4f")}${button(zalo, "Nhắn Zalo khách", "#0b5cd5")}${button(admin, "Mở trang quản trị", "#122c42")}</div><p style="margin:0;font-size:14px;color:#4a5a67">${note} Nút Zalo chỉ dùng được khi số này có Zalo.</p></div></body></html>`,
  };
}

/** Tách ô nhập (xuống dòng, dấu phẩy, chấm phẩy) thành danh sách email không trùng. */
export function parseEmails(value: string): { emails: string[]; invalid: string[] } {
  const parts = Array.from(new Set(value.split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean)));
  const ok = (v: string) => v.length <= 200 && /^[^\s@<>"']+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v);
  return { emails: parts.filter(ok), invalid: parts.filter((v) => !ok(v)) };
}
