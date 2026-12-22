import { NextResponse } from "next/server";
import { answer, fallbackReply } from "@/lib/ai/chat";
import { CHAT_LIMITS, parseChatInput } from "@/lib/chat";
import { allowed, clientHash, sameHost } from "@/lib/chat-guard";
import { getSiteInfo } from "@/lib/cms/site";

export const runtime = "nodejs";
export const maxDuration = 30;

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!sameHost(request)) return json({ error: "Yêu cầu không hợp lệ." }, 403);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 8000) return json({ error: "Yêu cầu quá lớn." }, 413);
  const body = await request.json().catch(() => null);
  const input = parseChatInput(body);
  if ("error" in input) return json({ error: input.error }, 400);
  if (
    !(await allowed("chat", clientHash(request), [
      [60, CHAT_LIMITS.perMinute],
      [3600, CHAT_LIMITS.perHour],
    ]))
  ) {
    const { contact } = await getSiteInfo();
    return json({ error: `Bạn hỏi hơi nhanh, vui lòng đợi một lúc rồi thử lại. Cần gấp thì gọi hotline ${contact.phoneDisplay} nhé.` }, 429);
  }
  try {
    return json(await answer(input.messages));
  } catch {
    const { contact } = await getSiteInfo().catch(() => ({ contact: { phoneDisplay: "" } }) as any);
    return json(fallbackReply(contact));
  }
}
