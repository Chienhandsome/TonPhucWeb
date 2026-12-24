"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { cmsBrowser } from "@/lib/cms/browser";
import { modules } from "@/lib/cms/config";
type Asset = {
  id: string;
  url: string;
  path: string;
  filename: string;
  created_at: string;
  bytes: number;
  pending_deletion: boolean;
};
export async function syncStorageLibrary() {
  const sb = cmsBrowser();
  const known = new Set<string>();
  for (let n = 0; ; n += 500) {
    const { data, error } = await sb
      .from("cms_media")
      .select("path")
      .range(n, n + 499);
    if (error) throw error;
    data.forEach((row) => known.add(row.path));
    if (data.length < 500) break;
  }
  const folders = [""];
  while (folders.length) {
    const prefix = folders.shift()!;
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await sb.storage
        .from("images")
        .list(prefix, {
          limit: 100,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
      if (error) throw error;
      for (const object of data) {
        const path = prefix ? `${prefix}/${object.name}` : object.name;
        if (!object.id) {
          folders.push(path);
          continue;
        }
        if (known.has(path)) continue;
        const { error: registered } = await sb.rpc("cms_media_register", {
          payload: {
            path,
            url: sb.storage.from("images").getPublicUrl(path).data.publicUrl,
            filename: object.name,
            mime_type: object.metadata?.mimetype || "application/octet-stream",
            bytes: object.metadata?.size || 0,
          },
        });
        if (registered && registered.code !== "23505") throw registered;
        known.add(path);
      }
      if (data.length < 100) break;
    }
  }
}
export async function uploadImage(file: File) {
  const allowed = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/x-icon",
    "image/vnd.microsoft.icon",
  ];
  if (!allowed.includes(file.type) || file.size > 20 * 1024 * 1024)
    throw new Error("Chỉ PNG/JPG/WebP/GIF/ICO, tối đa 20 MB.");
  const sb = cmsBrowser();
  const path = `cms/${crypto.randomUUID()}.${
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "img"
  }`;
  const { error } = await sb.storage
    .from("images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const url = sb.storage.from("images").getPublicUrl(path).data.publicUrl;
  const { error: registerError } = await sb.rpc("cms_media_register", {
    payload: {
      path,
      url,
      filename: file.name,
      mime_type: file.type,
      bytes: file.size,
    },
  });
  if (registerError)
    throw new Error(
      `Đã upload nhưng chưa đăng ký ảnh: ${registerError.message}. File: ${path}`,
    );
  return url;
}
async function allRows(table: string, columns: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await cmsBrowser()
      .from(table)
      .select(columns)
      .order("id")
      .range(from, from + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
/**
 * Nơi đang dùng của mọi ảnh, tính trong một lần thay vì hỏi database từng ảnh.
 * Chỉ để hiển thị: trước khi xóa, database tự kiểm tra lại (cms_media_delete_prepare).
 */
async function mediaUsage(assets: Asset[]) {
  const [records, revisions, posts] = await Promise.all([
    allRows("cms_records", "id,title,kind,data"),
    allRows("cms_revisions", "id,record_id,snapshot"),
    allRows("posts", "id,title,cover_image,content"),
  ]);
  const byId = new Map(records.map((r) => [r.id, r]));
  const byUrl = new Map<string, any[]>(assets.map((a) => [a.url, []]));
  const note = (value: unknown, use: any) => {
    const urls = JSON.stringify(value).match(/https?:\/\/[^"\\\s<>)]+/g) || [];
    for (const url of Array.from(new Set(urls))) byUrl.get(url)?.push(use);
  };
  for (const r of records)
    note(r.data, { id: r.id, title: r.title, kind: r.kind, source: "current" });
  const seen = new Map<string, Set<string>>();
  for (const v of revisions) {
    const r = byId.get(v.record_id);
    if (!r) continue;
    // Một mục sửa nhiều lần chỉ hiện một dòng "lịch sử" cho mỗi ảnh.
    const known = seen.get(r.id) || new Set<string>();
    seen.set(r.id, known);
    const urls = JSON.stringify(v.snapshot).match(/https?:\/\/[^"\\\s<>)]+/g) || [];
    for (const url of urls)
      if (!known.has(url)) {
        known.add(url);
        byUrl.get(url)?.push({ id: r.id, title: r.title, kind: r.kind, source: "revision" });
      }
  }
  for (const p of posts)
    note([p.cover_image, p.content], { id: p.id, title: p.title, kind: "legacy_article", source: "current" });
  return Object.fromEntries(assets.map((a) => [a.id, byUrl.get(a.url)!]));
}
const PAGE = 60;
export default function MediaLibrary({
  onSelect,
  onClose,
}: {
  onSelect?: (url: string) => void;
  onClose?: () => void;
}) {
  const [assets, setAssets] = useState<Asset[]>([]),
    [uses, setUses] = useState<Record<string, any[]>>({}),
    [query, setQuery] = useState(""),
    [unused, setUnused] = useState(false),
    [busy, setBusy] = useState(false),
    [limit, setLimit] = useState(PAGE),
    [message, setMessage] = useState("");
  async function load() {
    try {
      const sb = cmsBrowser();
      await syncStorageLibrary();
      const all: Asset[] = [];
      for (let from = 0; ; from += 500) {
        const { data, error } = await sb
          .from("cms_media")
          .select("*")
          .order("created_at", { ascending: false })
          .range(from, from + 499);
        if (error) throw error;
        all.push(...data);
        if (data.length < 500) break;
      }
      setAssets(all);
      setUses(await mediaUsage(all));
    } catch (e) {
      setMessage(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  async function upload(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    let done = 0;
    try {
      for (const file of Array.from(files)) {
        await uploadImage(file);
        done++;
      }
      setMessage(`Đã upload ${done} ảnh.`);
    } catch (e) {
      setMessage(`Đã upload ${done} ảnh. ${e.message}`);
    } finally {
      setBusy(false);
      await load();
    }
  }
  async function remove(a: Asset) {
    if (
      !confirm(
        `Xóa ảnh “${a.filename}”? Ảnh bị xóa không thể khôi phục từ thư viện.`,
      )
    )
      return;
    setBusy(true);
    try {
      const sb = cmsBrowser();
      const { error } = await sb.rpc("cms_media_delete_prepare", {
        asset_id: a.id,
      });
      if (error) throw error;
      const result = await sb.storage.from("images").remove([a.path]);
      if (result.error) {
        await sb.rpc("cms_media_delete_prepare", {
          asset_id: a.id,
          cancel: true,
        });
        throw result.error;
      }
      const finish = await sb.rpc("cms_media_delete_finish", {
        asset_id: a.id,
      });
      if (finish.error) throw finish.error;
      await load();
      setMessage("Đã xóa ảnh chưa sử dụng.");
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  const found = assets.filter(
    (a) =>
      a.filename.toLowerCase().includes(query.toLowerCase()) &&
      (!unused || uses[a.id]?.length === 0),
  );
  return (
    <section
      className={onSelect ? "cms-media-dialog" : "cms-media"}
      role={onSelect ? "dialog" : undefined}
      aria-modal={onSelect ? true : undefined}
      aria-label="Thư viện ảnh"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose?.();
      }}
    >
      <div className="cms-toolbar">
        <h2>Thư viện ảnh</h2>
        {onClose && <button type="button" onClick={onClose}>Đóng thư viện</button>}
      </div>
      <div className="cms-toolbar">
        <label className="cms-upload" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(!busy)upload(event.dataTransfer.files);}}>
          <span className="cms-file-button">
            {busy ? "Đang xử lý…" : "Chọn ảnh từ máy"}
          </span>
          <span className="cms-help">
            Chọn được nhiều ảnh cùng lúc, hoặc kéo thả ảnh vào khung này.
          </span>
          <input
            className="cms-file-input"
            aria-label="Upload ảnh"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon"
            multiple
            disabled={busy}
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <label>
          Tìm tên file
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            onKeyDown={(e) => {
              // Ô này có thể nằm trong form sửa nội dung: Enter không được gửi form đó.
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={unused}
            onChange={(e) => {
              setUnused(e.target.checked);
              setLimit(PAGE);
            }}
          />{" "}
          Chỉ ảnh chưa dùng
        </label>
      </div>
      <p>
        Ảnh gốc và watermark được giữ nguyên. Ảnh trong lịch sử/thùng rác cũng
        được coi là đang dùng.
      </p>
      <p role="status">{message}</p>
      <div className="cms-media-grid">
        {found
          .slice(0, limit)
          .map((a) => (
            <article key={a.id}>
              <img src={a.url} alt={a.filename} width={200} height={150} loading="lazy" />
              <strong>{a.filename}</strong>
              <small>
                {new Date(a.created_at).toLocaleString("vi-VN")} ·{" "}
                {Math.ceil(a.bytes / 1024)} KB
              </small>
              {(uses[a.id] || []).map((r, i) => (
                <Link
                  key={i}
                  href={`/admin/${modules.find((m) => m.kind === r.kind)?.route || "bai-viet"}?edit=${r.id}`}
                >
                  {r.title}
                  {r.source === "revision" ? " (lịch sử)" : ""}
                </Link>
              ))}
              <div className="cms-actions">
                {onSelect && (
                  <button
                    type="button"
                    disabled={busy || a.pending_deletion}
                    onClick={() => onSelect(a.url)}
                  >
                    Chọn ảnh
                  </button>
                )}
                <button
                  type="button"
                  className="cms-danger"
                  disabled={busy || !uses[a.id] || uses[a.id].length > 0}
                  onClick={() => remove(a)}
                >
                  Xóa ảnh
                </button>
                {a.pending_deletion && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await cmsBrowser().rpc("cms_media_delete_prepare", {
                        asset_id: a.id,
                        cancel: true,
                      });
                      load();
                    }}
                  >
                    Hủy trạng thái đang xóa
                  </button>
                )}
              </div>
            </article>
          ))}
      </div>
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)}>
          Xem thêm ảnh ({found.length - limit})
        </button>
      )}
      {!assets.length && <p>Chưa có ảnh nào, hoặc đang tải danh sách ảnh.</p>}
    </section>
  );
}
