import { requireAdmin } from "@/lib/cms/server";
import { sameHost } from "@/lib/chat-guard";
import { mailerReady, sendTestEmail } from "@/lib/mailer";

export const runtime = "nodejs";
export const maxDuration = 30;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Gửi email thử, chỉ tới danh sách đã lưu trong admin. */
export async function POST(request: Request) {
  if (!sameHost(request)) return fail("Yêu cầu không hợp lệ.", 403);
  let admin: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    admin = await requireAdmin();
  } catch {
    return fail("Không có quyền quản trị.", 403);
  }
  if (!mailerReady()) return fail("Máy chủ chưa cài tài khoản gửi email (SMTP_USER, SMTP_PASS).", 503);
  const { data, error } = await admin.sb.from("chat_settings").select("notify_emails").maybeSingle();
  if (error) return fail("Chưa đọc được danh sách email đã lưu.", 503);
  if (!data?.notify_emails?.length) return fail("Chưa lưu email nhận tin nào.", 400);
  try {
    await sendTestEmail(data.notify_emails);
    return Response.json({ ok: true });
  } catch (e: any) {
    console.error("[test-email]", e?.code || e?.name);
    return fail(e?.code === "EAUTH" ? "Tài khoản gửi email bị từ chối. Kiểm tra lại mật khẩu ứng dụng (SMTP_PASS)." : "Chưa gửi được email. Hãy thử lại sau ít phút.", 502);
  }
}
