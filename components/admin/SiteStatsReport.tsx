"use client";
import { useCallback, useEffect, useState } from "react";
import { cmsBrowser } from "@/lib/cms/browser";

type Row = { view: number; call: number; zalo: number };
type Report = { days: (Row & { day: string })[]; pages: (Row & { path: string })[] };

const number = (value: number) => Number(value).toLocaleString("vi-VN");

/** Lượt xem và lượt bấm Gọi/Zalo; số tổng theo ngày, không có thông tin người xem. */
export default function SiteStatsReport() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    const { data, error } = await cmsBrowser().rpc("site_stats_summary", { p_days: days });
    if (error)
      setError(
        /schema cache|does not exist|could not find/i.test(error.message)
          ? "Chưa bật phần thống kê. Cần chạy file cập nhật database 20261223230000_lead_notify_stats.sql trước."
          : error.message,
      );
    else setReport(data);
  }, [days]);
  useEffect(() => {
    load();
  }, [load]);
  const total = (key: keyof Row) =>
    (report?.days || []).reduce((sum, row) => sum + Number(row[key]), 0);
  const table = (head: string, rows: (Row & { name: string })[]) => (
    <div className="cms-ai-table">
      <table>
        <thead>
          <tr>
            {[head, "Lượt xem", "Bấm Gọi", "Bấm Zalo"].map((h) => (
              <th key={h} scope="col" style={{ textAlign: "left", padding: 8 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{number(row.view)}</td>
              <td>{number(row.call)}</td>
              <td>{number(row.zalo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      <h1>Lượt truy cập</h1>
      <p>
        Đếm lượt xem trang và lượt bấm nút Gọi, Zalo trên website. Một người xem nhiều trang được tính nhiều lượt.
      </p>
      <label>
        Khoảng thời gian{" "}
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 30, 90, 365].map((n) => (
            <option key={n} value={n}>{n} ngày gần đây</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="cms-error">{error}</p>}
      {!report && !error && <p>Đang tải…</p>}
      {report && !error && (
        <>
          <div className="cms-stats" style={{ margin: "16px 0" }}>
            <div><strong>{number(total("view"))}</strong>Lượt xem trang</div>
            <div><strong>{number(total("call"))}</strong>Lượt bấm Gọi</div>
            <div><strong>{number(total("zalo"))}</strong>Lượt bấm Zalo</div>
          </div>
          {report.days.length ? (
            <>
              <h2>Trang được xem nhiều</h2>
              {table("Trang", report.pages.map((p) => ({ ...p, name: p.path })))}
              <h2>Theo ngày</h2>
              {table("Ngày", report.days.map((d) => ({ ...d, name: d.day.split("-").reverse().join("/") })))}
            </>
          ) : (
            <p className="cms-empty">Chưa có lượt nào trong khoảng thời gian này.</p>
          )}
        </>
      )}
    </>
  );
}
