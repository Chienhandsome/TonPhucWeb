import "server-only";
import nodemailer from "nodemailer";
import { leadEmail, type LeadMail } from "@/lib/lead-mail";

export function mailerReady() {
  return !!(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

async function send(to: string[], subject: string, text: string, html?: string) {
  const user = process.env.SMTP_USER!.trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    // Mật khẩu ứng dụng Google hiển thị theo nhóm có dấu cách; bỏ dấu cách để dán thẳng được.
    auth: { user, pass: process.env.SMTP_PASS!.replace(/\s+/g, "") },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  await transport.sendMail({ from: { name: "Website Tôn Phúc", address: user }, to, subject, text, html });
}

/** Báo cửa hàng có khách mới. Lỗi email không được làm hỏng việc lưu thông tin khách. */
export async function notifyLead(to: string[], lead: LeadMail, siteUrl: string) {
  if (!to.length || !mailerReady()) return;
  const { subject, text, html } = leadEmail(lead, siteUrl);
  try {
    await send(to, subject, text, html);
  } catch (error: any) {
    // Không ghi tên/số điện thoại khách vào log.
    console.error("[lead-email] không gửi được:", error?.code || error?.name);
  }
}

export const sendTestEmail = (to: string[]) =>
  send(to, "Email thử từ website Tôn Phúc", "Đây là email thử. Khi có khách để lại số điện thoại trên website, thông báo sẽ gửi tới địa chỉ này.");
