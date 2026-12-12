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
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [before, setBefore] = useState<any>(null);
  const hasContent = !!(
    form.data.excerpt?.trim() || (form.data.blocks || []).some(filled)
  );

  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  async function generate() {
    if (busy || !topic.trim()) return;
    setBusy(true);
    setError("");
    setDraft(null);
    try {
      const response = await fetch("/api/admin/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, notes }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.blocks)
        setError(result?.error || "Máy chủ không phản hồi đúng. Hãy thử lại.");
      else setDraft(result);
    } catch {
      setError("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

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
            Chủ đề
            <input
              value={topic}
              maxLength={300}
              disabled={busy}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </label>
          <label>
            Tư liệu
            <textarea
              rows={7}
              value={notes}
              maxLength={10000}
              disabled={busy}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <div className="cms-actions cms-ai-actions">
            <button
              type="button"
              className="cms-primary"
              disabled={busy || !topic.trim()}
              onClick={generate}
            >
              {busy ? "Đang soạn…" : "Soạn"}
            </button>
            {busy && (
              <span role="status">
                AI đang viết, đã {seconds} giây (tối đa khoảng 1 phút).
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
                Đọc lại số liệu, giá và các chỗ [cần bổ sung] trước khi xuất bản.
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
