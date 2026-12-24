import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/cms/server";
import { CMS_TAG } from "@/lib/cms/public";
import { sameHost } from "@/lib/chat-guard";

/** Admin lưu xong gọi vào đây để khách thấy nội dung mới ngay. */
export async function POST(request: Request) {
  if (!sameHost(request)) return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  try {
    await requireAdmin();
  } catch {
    return Response.json({ error: "Không có quyền quản trị." }, { status: 403 });
  }
  revalidateTag(CMS_TAG);
  return Response.json({ ok: true });
}
