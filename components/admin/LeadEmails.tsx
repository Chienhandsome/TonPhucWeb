"use client";
import { useEffect, useState } from "react";
import { cmsBrowser } from "@/lib/cms/browser";
import { parseEmails } from "@/lib/lead-mail";

/** Ô nhập các email nhận tin khi có khách mới. Lưu ở bảng chỉ admin đọc được. */
export default function LeadEmails() {
  const [text, setText] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    cmsBrowser()
      .from("chat_settings")
      .select("notify_emails")
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data) return setState("missing");
        const value = (data.notify_emails || []).join("\n");
        setText(value);
        setSaved(value);
        setState("ready");
      });
  }, []);
  async function run(task: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await task());
    } catch (e: any) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  const save = () =>
    run(async () => {
      const { emails, invalid } = parseEmails(text);
      if (invalid.length) throw new Error(`Email chưa đúng: ${invalid.join(", ")}`);
      if (emails.length > 10) throw new Error("Tối đa 10 email.");
      const { data, error } = await cmsBrowser()
        .from("chat_settings")
        .update({ notify_emails: emails, updated_at: new Date().toISOString() })
        .eq("id", true)
        .select("notify_emails");
      if (error) throw error;
      if (!data?.length) throw new Error("Chưa lưu được. Hãy đăng nhập lại rồi thử lại.");
      setText(emails.join("\n"));
      setSaved(emails.join("\n"));
      return emails.length ? `Đã lưu ${emails.length} email.` : "Đã lưu. Hiện không có email nào nhận tin.";
    });
  const test = () =>
    run(async () => {
      const response = await fetch("/api/admin/test-email", { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Chưa gửi được email thử.");
      return "Đã gửi email thử. Hãy xem hộp thư, kể cả mục Thư rác.";
    });
  return (
    <section className="cms-note">
      <h2>Email nhận tin khi có khách mới</h2>
      {state === "loading" ? (
        <p>Đang tải…</p>
      ) : state === "missing" ? (
        <p>Chưa bật phần này. Cần chạy file cập nhật database 20261223230000_lead_notify_stats.sql trước.</p>
      ) : (
        <>
          <label>
            Mỗi dòng một email, tối đa 10
            <textarea rows={3} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="cms-actions">
            <button type="button" className="cms-primary" disabled={busy || text === saved} onClick={save}>
              Lưu email
            </button>
            <button type="button" disabled={busy || !saved || text !== saved} onClick={test}>
              Gửi email thử
            </button>
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
