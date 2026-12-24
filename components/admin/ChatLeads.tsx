"use client";
import { useCallback, useEffect, useState } from "react";
import { cmsBrowser } from "@/lib/cms/browser";
import LeadEmails from "./LeadEmails";

type Lead = {
  id: string;
  created_at: string;
  expires_at: string;
  name: string;
  phone: string;
  message: string;
  source_path: string | null;
  status: "new" | "contacted";
  contacted_at: string | null;
};

const when = (value: string) =>
  new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

// Danh sách khách để lại thông tin từ chatbox. Quyền do RLS (chỉ admin) quyết định.
export default function ChatLeads({ onMessage }: { onMessage: (text: string) => void }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [filter, setFilter] = useState<"new" | "all">("new");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const { data, error } = await cmsBrowser()
      .from("chat_leads")
      .select("id,created_at,expires_at,name,phone,message,source_path,status,contacted_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) {
      setError(
        /chat_leads|schema cache|relation/i.test(error.message)
          ? "Chưa có bảng lưu khách để lại thông tin. Cần chạy migration chat_leads trước."
          : error.message,
      );
      setLeads([]);
    } else setLeads((data || []) as Lead[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function mark(lead: Lead) {
    const contacted = lead.status !== "contacted";
    const { error } = await cmsBrowser()
      .from("chat_leads")
      .update({ status: contacted ? "contacted" : "new", contacted_at: contacted ? new Date().toISOString() : null })
      .eq("id", lead.id);
    if (error) onMessage(error.message);
    else load();
  }
  async function remove(lead: Lead) {
    if (!window.confirm(`Xóa vĩnh viễn thông tin của ${lead.name} (${lead.phone})? Không khôi phục được.`)) return;
    const { error } = await cmsBrowser().from("chat_leads").delete().eq("id", lead.id);
    if (error) onMessage(error.message);
    else {
      onMessage("Đã xóa thông tin khách.");
      load();
    }
  }
  async function purge() {
    const expired = (leads || []).filter((l) => new Date(l.expires_at) < new Date()).length;
    if (!window.confirm(`Xóa vĩnh viễn các thông tin đã quá thời hạn lưu (hiện thấy ${expired})? Không khôi phục được.`)) return;
    const { data, error } = await cmsBrowser().rpc("chat_leads_purge_expired");
    if (error) onMessage(error.message);
    else {
      onMessage(`Đã xóa ${data ?? 0} thông tin hết hạn.`);
      load();
    }
  }

  const shown = (leads || []).filter((l) => filter === "all" || l.status === "new");
  const expiredCount = (leads || []).filter((l) => new Date(l.expires_at) < new Date()).length;
  return (
    <>
      <h1>Khách để lại thông tin</h1>
      <p>
        Thông tin khách để lại trong chatbox hoặc ở trang sản phẩm (tên, số điện thoại, nhu cầu). Mỗi mục tự xóa vĩnh viễn sau 90 ngày.
      </p>
      <LeadEmails />
      <div className="cms-toolbar" style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <button type="button" onClick={() => setFilter("new")} aria-pressed={filter === "new"}>
          Chưa liên hệ ({(leads || []).filter((l) => l.status === "new").length})
        </button>
        <button type="button" onClick={() => setFilter("all")} aria-pressed={filter === "all"}>
          Tất cả ({(leads || []).length})
        </button>
        <button type="button" onClick={load}>Tải lại</button>
        {expiredCount > 0 && (
          <button type="button" onClick={purge}>
            Xóa mục hết hạn ({expiredCount})
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {leads === null ? (
        <p>Đang tải…</p>
      ) : !shown.length && !error ? (
        <p>Chưa có khách nào để lại thông tin.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 10 }}>
          {shown.map((l) => (
            <li key={l.id} style={{ border: "1px solid #d8e0e6", borderRadius: 8, padding: 12, background: l.status === "new" ? "#fff" : "#f4f6f8" }}>
              <p style={{ margin: 0 }}>
                <strong>{l.name}</strong> · <a href={`tel:${l.phone}`}>{l.phone}</a>{" "}
                <small>
                  {when(l.created_at)}
                  {l.source_path ? ` · từ trang ${l.source_path}` : ""}
                </small>
              </p>
              <p style={{ margin: "6px 0", whiteSpace: "pre-wrap" }}>{l.message}</p>
              <p style={{ margin: 0, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button type="button" onClick={() => mark(l)}>
                  {l.status === "new" ? "Đánh dấu đã liên hệ" : `Đã liên hệ ${l.contacted_at ? when(l.contacted_at) : ""} · bỏ đánh dấu`}
                </button>
                <button type="button" onClick={() => remove(l)}>Xóa</button>
                <small>Hết hạn lưu: {when(l.expires_at)}</small>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
