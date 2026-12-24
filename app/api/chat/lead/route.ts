import { NextResponse, after } from "next/server";
import { CHAT_LIMITS, parseLeadInput } from "@/lib/chat";
import { allowed, clientHash, sameHost } from "@/lib/chat-guard";
import { getSupabase } from "@/lib/supabase";
import { getSiteInfo } from "@/lib/cms/site";
import { notifyLead } from "@/lib/mailer";
import { getCatalog } from "@/lib/catalog";
import { productLabel } from "@/lib/gas";

export const runtime = "nodejs";
export const maxDuration = 15;

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!sameHost(request)) return json({ error: "Yêu cầu không hợp lệ." }, 403);
  if (Number(request.headers.get("content-length") || 0) > 8000) return json({ error: "Yêu cầu quá lớn." }, 413);
  const body = await request.json().catch(() => null);
  const slug = typeof body?.product === "string" ? body.product : "";
  const item = slug ? (await getCatalog()).products.find((p) => p.slug === slug) : undefined;
  const product = item ? productLabel(item) : "";
  const lead = parseLeadInput(body, product);
  if ("error" in lead) return json({ error: lead.error }, 400);
  const { contact } = await getSiteInfo();
  const busy = `Hệ thống chưa nhận được thông tin lúc này. Bạn vui lòng gọi hotline ${contact.phoneDisplay} hoặc nhắn Zalo giúp Tôn Phúc nhé.`;
  const hash = clientHash(request);
  if (!(await allowed("lead", hash, [[3600, CHAT_LIMITS.leadPerHour]]))) return json({ error: busy }, 429);
  const sb = getSupabase();
  if (!sb) return json({ error: busy }, 503);
  const values = {
    p_name: lead.name,
    p_phone: lead.phone,
    p_message: lead.message,
    p_path: lead.path,
    p_hash: hash,
    p_website: lead.website,
  };
  const secret = process.env.CHAT_SERVER_SECRET?.trim();
  // Có khóa máy chủ thì dùng hàm mới (chặn gửi thẳng, trả email nhận tin). Chưa cài thì vẫn lưu theo cách cũ, không gửi email.
  const { data: raw, error } = secret
    ? await sb.rpc("chat_lead_create", { p_secret: secret, ...values })
    : await sb.rpc("chat_submit_lead", values);
  if (error) {
    console.error("[lead]", error.code);
    return json({ error: busy }, 503);
  }
  const data = secret ? raw?.result : raw;
  if (data === "rate_limited") return json({ error: busy }, 429);
  if (data === "invalid") return json({ error: "Thông tin chưa hợp lệ, bạn kiểm tra lại giúp nhé." }, 400);
  // Gửi email sau khi đã trả lời khách để khách không phải chờ.
  // Link trong email theo đúng tên miền khách đang xem (sameHost đã kiểm Origin), không lấy SITE_URL vì khách có thể đang ở bản xem thử.
  const siteUrl = new URL(request.headers.get("origin")!).origin;
  if (secret && raw?.emails?.length) after(() => notifyLead(raw.emails, { ...lead, product }, siteUrl));
  // 'duplicate': số này vừa gửi trong 10 phút, database không lưu thêm. Form sản phẩm báo rõ để khách không tưởng đã hỏi thêm món mới.
  return json({ ok: true, ...(data === "duplicate" ? { duplicate: true } : {}) });
}
