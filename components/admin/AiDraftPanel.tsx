"use client";
import { useEffect, useState } from "react";
import type { Draft } from "@/lib/ai/draft";
import { slugify } from "@/lib/cms/config";

const filled = (block: any) =>
  !!(
    block.text?.trim() ||
    block.src ||
    block.rows?.some((row: string[]) => row.some((cell) => cell?.trim()))
  );

export default function AiDraftPanel({
  form,
  setForm,
  autoSlug,
}: {
  form: any;
  setForm: (update: (old: any) => any) => void;
  autoSlug: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [asked, setAsked] = useState<{
    content: string;
    questions: string[];
    answers: string[];
  } | null>(null);
  const [busy, setBusy] = useState<"" | "questions" | "write">("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [before, setBefore] = useState<any>(null);
  // Sửa nội dung gốc thì câu hỏi cũ hết hiệu lực (sửa lại như cũ thì hiện lại).
  const step2 = asked?.content === content ? asked : null;
  const hasContent = !!(
    form.data.excerpt?.trim() || (form.data.blocks || []).some(filled)
  );

  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  async function request(body: object) {
    let response: Response;
    try {
      response = await fetch("/api/admin/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result)
      throw new Error(
        result?.error || "Máy chủ không phản hồi đúng. Hãy thử lại.",
      );
    return result;
  }

  async function write(answers: { question: string; answer: string }[]) {
    setBusy("write");
    setDraft(await request({ step: "write", content, answers }));
  }

  async function run(action: () => Promise<void>) {
    if (busy || !content.trim()) return;
    setError("");
    setDraft(null);
    try {
      await action();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  const next = () =>
    run(async () => {
      setBusy("questions");
      const { questions } = await request({ step: "questions", content });
      setAsked({ content, questions, answers: questions.map(() => "") });
      if (!questions.length) await write([]);
    });

  const writeWithAnswers = () =>
    run(() =>
      write(
        step2.questions
          .map((question, i) => ({ question, answer: step2.answers[i] }))
          .filter((a) => a.answer.trim()),
      ),
    );

  function apply(mode: "fill" | "append" | "replace") {
    setBefore({
      title: form.title,
      slug: form.slug,
      excerpt: form.data.excerpt,
      blocks: form.data.blocks,
    });
    setForm((old: any) => {
      const replace = mode === "replace";
      const current = old.data.blocks || [];
      const title = replace || !old.title.trim() ? draft.title : old.title;
      return {
        ...old,
        title,
        ...(title !== old.title && autoSlug ? { slug: slugify(title) } : {}),
        data: {
          ...old.data,
          excerpt:
            replace || !old.data.excerpt?.trim()
              ? draft.excerpt
              : old.data.excerpt,
          blocks: replace
            ? [
                ...draft.blocks,
                ...current.filter((b: any) => b.type === "image" && b.src),
              ]
            : [...current.filter(filled), ...draft.blocks],
        },
      };
    });
    setDraft(null);
  }

  function undo() {
    setForm((old: any) => ({
      ...old,
      title: before.title,
      slug: before.slug,
      data: { ...old.data, excerpt: before.excerpt, blocks: before.blocks },
    }));
    setBefore(null);
  }

  return (
    <div className="cms-field">
      <div className="cms-actions cms-ai-actions">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          Soạn nháp bằng AI
        </button>
        {before && (
          <>
            <span role="status">Đã đưa bản nháp vào form, chưa lưu.</span>
            <button type="button" onClick={undo}>
              Hoàn tác
            </button>
          </>
        )}
      </div>
      {open && (
        <div className="cms-block cms-field">
          <p className="cms-help">
            Đừng dán thông tin khách hàng hay giá nội bộ.
          </p>
          <label>
            Bạn muốn viết về gì? Gõ hoặc dán những gì đang có.
            <textarea
              rows={7}
              value={content}
              maxLength={10000}
              disabled={!!busy}
              onChange={(e) => setContent(e.target.value)}
            />
          </label>
          {step2?.questions.map((question, i) => (
            <label key={i}>
              {question}
              <input
                value={step2.answers[i]}
                maxLength={500}
                disabled={!!busy}
                onChange={(e) =>
                  setAsked({
                    ...step2,
                    answers: step2.answers.map((a, j) =>
                      i === j ? e.target.value : a,
                    ),
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
            </label>
          ))}
          {!!step2?.questions.length && (
            <p className="cms-help">Câu nào không biết thì để trống.</p>
          )}
          <div className="cms-actions cms-ai-actions">
            <button
              type="button"
              className="cms-primary"
              disabled={!!busy || !content.trim()}
              onClick={step2 ? writeWithAnswers : next}
            >
              {step2 ? "Viết bài" : "Tiếp tục"}
            </button>
            <button
              type="button"
              disabled={!!busy || !content.trim()}
              onClick={() => run(() => write([]))}
            >
              Bỏ qua, viết luôn
            </button>
            {busy && (
              <span role="status">
                {busy === "questions" ? "AI đang đọc" : "AI đang viết"}, đã{" "}
                {seconds} giây (tối đa khoảng 1 phút).
              </span>
            )}
          </div>
          <p role="alert" className="cms-error">
            {error}
          </p>
          {draft && (
            <>
              <div className="cms-ai-preview">
                <h3>{draft.title}</h3>
                <p>
                  <em>{draft.excerpt}</em>
                </p>
                {draft.blocks.map((block, i) =>
                  block.type === "table" ? (
                    <div className="cms-ai-table" key={i}>
                      <table>
                        <tbody>
                          {block.rows.map((row, r) => (
                            <tr key={r}>
                              {row.map((cell, c) => (
                                <td key={c}>{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : block.type === "heading" ? (
                    <h4 key={i}>{block.text}</h4>
                  ) : (
                    <p key={i}>{block.text}</p>
                  ),
                )}
              </div>
              <p className="cms-note">
                Đọc lại số liệu và giá trước khi xuất bản.
              </p>
              <div className="cms-actions cms-ai-actions">
                {hasContent ? (
                  <>
                    <button
                      type="button"
                      className="cms-primary"
                      onClick={() => apply("append")}
                    >
                      Thêm vào cuối
                    </button>
                    <button type="button" onClick={() => apply("replace")}>
                      Thay nội dung
                    </button>
                    <button type="button" onClick={() => setDraft(null)}>
                      Hủy
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="cms-primary"
                    onClick={() => apply("fill")}
                  >
                    Dùng bản nháp
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
