import { NextResponse } from "next/server";
import {
  Answer,
  createDraft,
  createQuestions,
  DraftError,
} from "@/lib/ai/draft";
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

/** Tối đa 4 cặp; cặp không có câu trả lời bị bỏ. Trả null nếu sai. */
function readAnswers(value: unknown): Answer[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 4) return null;
  const answers: Answer[] = [];
  for (const item of value) {
    const { question, answer } = item || {};
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.length > 200 ||
      typeof answer !== "string" ||
      answer.length > 500
    )
      return null;
    if (answer.trim())
      answers.push({ question: question.trim(), answer: answer.trim() });
  }
  return answers;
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
  const step = body?.step;
  if (step !== "questions" && step !== "write")
    return fail("Yêu cầu không hợp lệ.", 400);
  const content =
    typeof body.content === "string" ? body.content.trim() : "";
  if (!content || content.length > 10000)
    return fail("Hãy nhập nội dung, tối đa 10.000 ký tự.", 400);
  const answers = readAnswers(body.answers);
  if (!answers)
    return fail("Tối đa 4 câu trả lời, mỗi câu không quá 500 ký tự.", 400);
  try {
    return NextResponse.json(
      step === "questions"
        ? { questions: await createQuestions(content) }
        : // Bài viết không dùng chuyên mục và tag (quyết định 23/12/2026).
          await createDraft(content, answers, { categories: [], tags: [] }),
    );
  } catch (error) {
    if (error instanceof DraftError)
      return fail(error.message, error.status);
    return fail("Không soạn được bản nháp. Hãy thử lại.", 500);
  }
}
