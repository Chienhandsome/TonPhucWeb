import { NextResponse } from "next/server";
import { CHAT_LIMITS, parseLeadInput } from "@/lib/chat";
import { allowed, clientHash, sameHost } from "@/lib/chat-guard";
import { getSupabase } from "@/lib/supabase";
import { getSiteInfo } from "@/lib/cms/site";

export const runtime = "nodejs";
export const maxDuration = 15;

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!sameHost(request)) return json({ error: "Yêu cầu không hợp lệ." }, 403);
  if (Number(request.headers.get("content-length") || 0) > 8000) return json({ error: "Yêu cầu quá lớn." }, 413);
  const lead = parseLeadInput(await request.json().catch(() => null));
  if ("error" in lead) return json({ error: lead.error }, 400);
  const { contact } = await getSiteInfo();
  const busy = `Hệ thống chưa nhận được thông tin lúc này. Bạn vui lòng gọi hotline ${contact.phoneDisplay} hoặc nhắn Zalo giúp Tôn Phúc nhé.`;
  const hash = clientHash(request);
  if (!(await allowed("lead", hash, [[3600, CHAT_LIMITS.leadPerHour]]))) return json({ error: busy }, 429);
  const sb = getSupabase();
  if (!sb) return json({ error: busy }, 503);
  const { data, error } = await sb.rpc("chat_submit_lead", {
    p_name: lead.name,
    p_phone: lead.phone,
    p_message: lead.message,
    p_path: lead.path,
    p_hash: hash,
    p_website: lead.website,
  });
  if (error) return json({ error: busy }, 503);
  if (data === "rate_limited") return json({ error: busy }, 429);
  if (data === "invalid") return json({ error: "Thông tin chưa hợp lệ, bạn kiểm tra lại giúp nhé." }, 400);
  // 'ok' và 'duplicate' đều báo đã nhận để khách không gửi lặp.
  return json({ ok: true });
}
