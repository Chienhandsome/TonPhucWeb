import "server-only";
import { createHmac } from "node:crypto";
import { getSupabase } from "@/lib/supabase";

export function sameHost(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Băm IP bằng khóa riêng của máy chủ; không lưu và không gửi IP thô đi đâu. */
export function clientHash(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  const salt = process.env.CHAT_HASH_SALT || process.env.GEMINI_API_KEY || "tonphuc-chat";
  return createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);
}

// Lớp 1: bộ đếm trong bộ nhớ của từng instance (không bền, nhưng chặn dồn dập khi database lỗi).
const memory = new Map<string, { start: number; hits: number }>();
export function memoryHit(key: string, windowMs: number, limit: number) {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of Array.from(memory)) if (now - v.start > 3_600_000) memory.delete(k);
  const entry = memory.get(key);
  if (!entry || now - entry.start >= windowMs) {
    memory.set(key, { start: now, hits: 1 });
    return true;
  }
  entry.hits++;
  return entry.hits <= limit;
}

/**
 * Lớp 2: bộ đếm trong database (chat_rate_hit) dùng chung giữa các instance.
 * Database lỗi hoặc chưa có hàm thì dựa vào lớp 1, không chặn nhầm khách.
 */
export async function allowed(scope: "chat" | "lead", hash: string, windows: [number, number][]) {
  for (const [seconds, limit] of windows)
    if (!memoryHit(`${scope}:${hash}:${seconds}`, seconds * 1000, limit)) return false;
  const sb = getSupabase();
  if (!sb) return true;
  for (const [seconds, limit] of windows) {
    const { data, error } = await sb.rpc("chat_rate_hit", {
      p_key: `${scope}:${hash}`,
      p_window_seconds: seconds,
      p_limit: limit,
    });
    if (error) return true;
    if (data === false) return false;
  }
  return true;
}
