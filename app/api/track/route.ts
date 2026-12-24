import { clientHash, memoryHit, sameHost } from "@/lib/chat-guard";
import { parseHit } from "@/lib/stats";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

// Luôn trả 204: thống kê lỗi hay chưa cấu hình thì khách không bị ảnh hưởng.
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  const secret = process.env.CHAT_SERVER_SECRET?.trim();
  const sb = getSupabase();
  if (!secret || !sb || !sameHost(request) || Number(request.headers.get("content-length") || 0) > 500) return done;
  const hit = parseHit(await request.json().catch(() => null), request.headers.get("user-agent") || "");
  if (!hit || !memoryHit(`track:${clientHash(request)}`, 60_000, 60)) return done;
  const { error } = await sb.rpc("site_stat_hit", { p_secret: secret, p_kind: hit.kind, p_path: hit.path });
  if (error) console.error("[track]", error.code);
  return done;
}
