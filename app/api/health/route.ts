import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cho công cụ theo dõi: 200 khi web và database đều trả lời, 503 khi database lỗi. */
export async function GET() {
  const sb = getSupabase();
  const headers = { "Cache-Control": "no-store" };
  if (!sb) return Response.json({ ok: false }, { status: 503, headers });
  const { error } = await sb.from("cms_routes").select("path").limit(1).abortSignal(AbortSignal.timeout(5000));
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers });
}
