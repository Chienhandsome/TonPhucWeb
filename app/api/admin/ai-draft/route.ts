import { NextResponse } from "next/server";
import { createDraft, DraftError } from "@/lib/ai/draft";
import { requireAdmin } from "@/lib/cms/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

function sameHost(request: Request) {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return fail(
      "Không có quyền quản trị. Hãy đăng nhập lại bằng tài khoản quản trị.",
      403,
    );
  }
  if (!sameHost(request))
    return fail("Yêu cầu không đến từ trang quản trị.", 403);
  const body = await request.json().catch(() => null);
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  const notes = body?.notes ?? "";
  if (!topic || topic.length > 300)
    return fail("Hãy nhập chủ đề, tối đa 300 ký tự.", 400);
  if (typeof notes !== "string" || notes.length > 10000)
    return fail("Tư liệu tối đa 10.000 ký tự.", 400);
  try {
    return NextResponse.json(await createDraft(topic, notes.trim()));
  } catch (error) {
    if (error instanceof DraftError)
      return fail(error.message, error.status);
    return fail("Không soạn được bản nháp. Hãy thử lại.", 500);
  }
}
