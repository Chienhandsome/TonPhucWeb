"use client";
import { useState } from "react";
import JSZip from "jszip";
import { csvRecords, parseCsvRecords } from "@/lib/cms/transfer";
import { cmsBrowser } from "@/lib/cms/browser";
import { CmsRecord, modules, publicationErrors } from "@/lib/cms/config";
import { uploadImage, syncStorageLibrary } from "./MediaLibrary";
const download = (name: string, blob: Blob) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const json = (data: any) =>
  new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
async function snapshot() {
  const { data, error } = await cmsBrowser().rpc("cms_snapshot");
  if (error) throw error;
  return data;
}

export default function DataTools({
  records,
  onDone,
}: {
  records: CmsRecord[];
  onDone: () => void;
}) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [items, setItems] = useState<any[]>([]),
    [errors, setErrors] = useState<string[]>([]),
    [skip, setSkip] = useState(false),
    [backup, setBackup] = useState<{ zip: JSZip; manifest: any } | null>(null),
    [fileName, setFileName] = useState("");
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function exportFile(type: "json" | "csv") {
    await run(async () => {
      const current = await snapshot();
      const rows = current.records as CmsRecord[];
      const { error } = await cmsBrowser().rpc("cms_event", {
        event_action: "export",
        event_detail: { format: type, count: rows.length },
      });
      if (error) throw error;
      download(
        `tonphuc-data-${new Date().toISOString().slice(0, 10)}.${type}`,
        type === "json"
          ? json({ format: "tonphuc-cms", version: 1, records: rows })
          : new Blob(["\uFEFF" + csvRecords(rows)], {
              type: "text/csv;charset=utf-8",
            }),
      );
      setMessage(
        `Đã tải về ${rows.length} mục, gồm cả bản nháp và mục trong thùng rác.`,
      );
    });
  }
  async function fullBackup() {
    await run(async () => {
      await syncStorageLibrary();
      const sb = cmsBrowser();
      const archive = await snapshot();
      const assets = archive.media;
      const currentRecords = archive.records as CmsRecord[];
      const revisions = archive.revisions;
      const audit = archive.audit;
      const legacyPosts = archive.legacy.posts;
      const legacyCategories = archive.legacy.categories;
      const zip = new JSZip();
      const manifest = {
        version: 1,
        created_at: new Date().toISOString(),
        files: [] as any[],
      };
      let total = 0;
      for (let i = 0; i < assets.length; i++) {
        const asset = assets[i];
        const usage = [
          ...currentRecords
            .filter((r) => JSON.stringify(r.data).includes(asset.url))
            .map((r) => ({
              id: r.id,
              title: r.title,
              kind: r.kind,
              source: "current",
            })),
          ...revisions
            .filter((r) => JSON.stringify(r.snapshot).includes(asset.url))
            .map((r) => ({ id: r.record_id, source: "revision" })),
          ...legacyPosts
            .filter((r) => JSON.stringify(r).includes(asset.url))
            .map((r) => ({
              id: r.id,
              title: r.title,
              kind: "legacy_article",
              source: "current",
            })),
        ];
        if (!usage.length) continue;
        total += Number(asset.bytes);
        if (total > 200 * 1024 * 1024)
          throw new Error(
            "Ảnh đang dùng nặng hơn 200 MB nên chưa tạo được file sao lưu (web không tạo file thiếu ảnh). Hãy nhờ người hỗ trợ kỹ thuật sao lưu theo cách khác.",
          );
        setMessage(`Đang sao lưu ảnh ${i + 1}/${assets.length}…`);
        const { data: blob, error: de } = await sb.storage
          .from("images")
          .download(asset.path);
        if (de) throw de;
        const bytes = await blob.arrayBuffer();
        const sha = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        )
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
        const file = `images/${asset.id}.${asset.filename.split(".").pop() || "img"}`;
        zip.file(file, bytes);
        manifest.files.push({ ...asset, file, sha256: sha, usage });
      }
      zip.file(
        "data.json",
        JSON.stringify({
          format: "tonphuc-cms",
          version: 1,
          records: currentRecords,
          revisions,
          audit,
          legacy: { posts: legacyPosts, categories: legacyCategories },
        }),
      );
      zip.file("manifest.json", JSON.stringify(manifest, null, 2));
      const result = await sb.rpc("cms_event", {
        event_action: "backup",
        event_detail: {
          records: currentRecords.length,
          images: manifest.files.length,
        },
      });
      if (result.error) throw result.error;
      download(
        `tonphuc-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.zip`,
        await zip.generateAsync({ type: "blob", compression: "DEFLATE" }),
      );
      setMessage(
        "Đã tạo file sao lưu (.zip) gồm dữ liệu và ảnh đang dùng. Hãy giữ file ở nơi an toàn.",
      );
    });
  }
  function validate(rows: any[]) {
    const issue: string[] = [];
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      const prefix = `Mục số ${i + 1}`;
      if (!r || typeof r !== "object" || Array.isArray(r)) {
        issue.push(`${prefix}: mục không hợp lệ`);
        return;
      }
      if (!modules.some((m) => m.kind === r.kind))
        issue.push(`${prefix}: loại nội dung không hợp lệ`);
      if (typeof r.title !== "string" || !r.title.trim())
        issue.push(`${prefix}: thiếu tiêu đề`);
      if (!r.slug) issue.push(`${prefix}: thiếu đường dẫn`);
      const key = r.kind + ":" + r.slug;
      if (seen.has(key)) issue.push(`${prefix}: trùng đường dẫn trong file`);
      seen.add(key);
      try {
        if (r.data?.schema_json) JSON.parse(r.data.schema_json);
      } catch {
        issue.push(`${prefix}: phần Schema JSON (mã cho Google) viết sai`);
      }
      if (r.status === "published" && typeof r.title === "string")
        publicationErrors({ ...r, data: r.data || {} }).forEach((e) =>
          issue.push(`${prefix}: ${e}`),
        );
    });
    return issue;
  }
  async function read(file?: File) {
    if (!file) return;
    await run(async () => {
      setBackup(null);
      setItems([]);
      setErrors([]);
      let rows: any[];
      if (file.name.endsWith(".zip")) {
        const zip = await JSZip.loadAsync(file);
        const manifest = JSON.parse(
          await zip.file("manifest.json")!.async("string"),
        );
        const data = JSON.parse(await zip.file("data.json")!.async("string"));
        if (manifest.version !== 1 || data.version !== 1)
          throw new Error("Web không đọc được phiên bản file sao lưu này");
        setBackup({ zip, manifest });
        rows = data.records;
      } else if (file.name.endsWith(".csv")) {
        rows = parseCsvRecords(await file.text());
      } else {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data) && data.version !== 1)
          throw new Error("Web không đọc được phiên bản file JSON này");
        rows = Array.isArray(data) ? data : data.records;
      }
      if (!Array.isArray(rows))
        throw new Error("File không có danh sách nội dung để nhập.");
      setItems(rows);
      setErrors(validate(rows));
      setMessage(`Đã đọc ${rows.length} mục. Chưa lưu gì.`);
    });
  }
  async function importData() {
    await run(async () => {
      if (
        !confirm("Nhập dữ liệu vừa kiểm tra? Web không tự xóa dữ liệu đang có.")
      )
        return;
      let rows = items.map((r, index) => ({
        ...r,
        data: { ...r.data },
        _line: index + 1,
      }));
      let archive: any = null;
      if (backup) {
        if (records.length)
          throw new Error(
            "Chỉ khôi phục được file sao lưu (.zip) khi trang quản trị đang trống, để tránh ghi đè. Muốn nhập chọn lọc, hãy dùng file JSON hoặc file Excel (.csv).",
          );
        archive = JSON.parse(
          await backup.zip.file("data.json")!.async("string"),
        );
        const mapping: Record<string, string> = {};
        for (const f of backup.manifest.files) {
          const bytes = await backup.zip.file(f.file)?.async("arraybuffer");
          if (!bytes) throw new Error(`File sao lưu thiếu ảnh: ${f.file}`);
          const sha = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          )
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
          if (sha !== f.sha256)
            throw new Error(
              `Ảnh trong file sao lưu bị hỏng hoặc đã bị đổi: ${f.file}`,
            );
          mapping[f.url] = await uploadImage(
            new File([bytes], f.filename, { type: f.mime_type }),
          );
        }
        let serialized = JSON.stringify(archive);
        for (const [from, to] of Object.entries(mapping))
          serialized = serialized.split(from).join(to);
        archive = JSON.parse(serialized);
        rows = archive.records;
      }
      const sb = cmsBrowser();
      let done = 0;
      const report: string[] = [];
      rows.sort((a, b) => {
        const rank = (r: any) =>
          ["product_category", "article_category", "tag"].includes(r.kind)
            ? r.data?.parent_id
              ? 1
              : 0
            : 2;
        return rank(a) - rank(b);
      });
      if (skip && !backup) {
        for (let i = 0; i < rows.length; i++) {
          const item = rows[i];
          const { error } = await sb.rpc("cms_import", { items: [item] });
          if (error)
            report.push(
              `Mục số ${item._line || i + 1} (${item.title}): ${error.message}`,
            );
          else done++;
        }
      } else {
        if (errors.length)
          throw new Error("Sửa các lỗi trước khi nhập toàn bộ.");
        if (backup) {
          const { data, error } = await sb.rpc("cms_restore", { archive });
          if (error) throw error;
          done = data;
        } else
          // Database nhận tối đa 500 mục mỗi lượt; mỗi lượt lưu trọn hoặc không lưu gì.
          for (let i = 0; i < rows.length; i += 500) {
            const { data, error } = await sb.rpc("cms_import", {
              items: rows.slice(i, i + 500),
            });
            if (error) {
              if (done) onDone();
              throw new Error(
                `${done ? `Đã nhập ${done} mục đầu, phần còn lại chưa nhập. ` : ""}${error.message}`,
              );
            }
            done += data;
          }
      }
      const { error } = await sb.rpc("cms_event", {
        event_action: backup ? "restore" : "import",
        event_detail: { success: done, failed: report.length },
      });
      if (error) throw error;
      setErrors(report);
      setMessage(
        `Đã nhập ${done} mục; bị lỗi và bỏ qua ${report.length} mục. ${backup ? "Ảnh đã được gắn lại vào đúng nội dung." : ""}`,
      );
      onDone();
    });
  }
  return (
    <section>
      <h2>Sao lưu và nhập dữ liệu</h2>
      <p>
        File tải về dạng JSON hoặc Excel chỉ chứa đường link ảnh. File sao lưu
        (.zip) chứa cả những ảnh đang dùng. Thông tin khách để lại và số lượt
        truy cập không nằm trong các file này.
      </p>
      <div className="cms-data-actions">
        <div>
          <button className="cms-primary" disabled={busy} onClick={fullBackup}>
            Sao lưu toàn bộ dữ liệu
          </button>
          <span className="cms-help">
            Nên làm trước khi sửa nhiều. Tải về máy một file gồm nội dung và ảnh
            đang dùng.
          </span>
        </div>
        <div>
          <button disabled={busy} onClick={() => exportFile("json")}>
            Tải dữ liệu về (file JSON)
          </button>
          <span className="cms-help">
            Dùng khi cần chuyển dữ liệu hoặc gửi người hỗ trợ kỹ thuật.
          </span>
        </div>
        <div>
          <button disabled={busy} onClick={() => exportFile("csv")}>
            Tải dữ liệu về (mở bằng Excel)
          </button>
          <span className="cms-help">
            Dùng khi muốn xem danh sách trong Excel.
          </span>
        </div>
        <div>
          <div className="cms-actions">
            <button
              onClick={() =>
                download(
                  "tonphuc-template.json",
                  json({
                    format: "tonphuc-cms",
                    version: 1,
                    records: [
                      {
                        kind: "product",
                        title: "",
                        slug: "",
                        status: "draft",
                        data: {},
                      },
                    ],
                  }),
                )
              }
            >
              Tải file mẫu (JSON)
            </button>
            <button
              onClick={() =>
                download(
                  "tonphuc-template.csv",
                  new Blob(
                    [
                      "\uFEFF" +
                        csvRecords([
                          {
                            kind: "product",
                            title: "",
                            slug: "",
                            status: "draft",
                            data: {},
                          },
                        ]),
                    ],
                    { type: "text/csv;charset=utf-8" },
                  ),
                )
              }
            >
              Tải file mẫu (Excel)
            </button>
          </div>
          <span className="cms-help">Điền theo mẫu rồi nhập lên.</span>
        </div>
      </div>
      <div className="cms-note">
        Khôi phục từ file sao lưu (.zip, phiên bản 1) sẽ đưa lại các mục, lịch sử
        sửa, nhật ký và ảnh. Chỉ khôi phục được khi trang quản trị đang trống;
        không ghi đè dữ liệu cũ đã có. Trước mỗi đợt thay đổi lớn, nên kiểm tra
        file sao lưu ở một bản chạy thử riêng.
      </div>
      <label>
        Nhập dữ liệu từ file
        <span className="cms-help">
          Chọn file xong, web chỉ kiểm tra, chưa lưu gì.
        </span>
        <span className="cms-file-button">Chọn file từ máy</span>
        <span className="cms-help">
          {fileName ? `Đã chọn: ${fileName}` : "Chưa chọn file nào."}
        </span>
        <input
          className="cms-file-input"
          type="file"
          accept=".csv,.json,.zip"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            setFileName(file?.name || "");
            read(file);
            e.target.value = "";
          }}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={skip}
          disabled={!!backup}
          onChange={(e) => setSkip(e.target.checked)}
        />{" "}
        Vẫn nhập các mục đúng, bỏ mục bị lỗi
        <span className="cms-help">Không dùng cho file sao lưu .zip.</span>
      </label>
      <button
        disabled={busy || !items.length || (!skip && errors.length > 0)}
        onClick={importData}
      >
        {busy ? "Đang xử lý…" : `Nhập ${items.length} mục`}
      </button>
      <pre role="status" className="cms-report">
        {message}
      </pre>
      {errors.length > 0 && (
        <ul className="cms-error">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
