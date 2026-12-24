"use client";
// Dùng khi chính khung trang (layout) lỗi, nên không dựa vào CSS, bản dịch hay dữ liệu nào khác.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="vi">
      <body style={{ fontFamily: "Arial, sans-serif", padding: "64px 20px", textAlign: "center", color: "#122c42", fontSize: 18, lineHeight: 1.6 }}>
        <h1 style={{ fontSize: 28 }}>Website đang tạm gián đoạn</h1>
        <p>Bạn vui lòng thử lại, hoặc gọi Tôn Phúc để được hỗ trợ ngay.</p>
        <p><a href="tel:0903863797" style={{ color: "#b51e25", fontSize: 26, fontWeight: 700 }}>0903.863.797</a></p>
        <button onClick={reset} style={{ minHeight: 48, padding: "0 24px", fontSize: 17, border: 0, borderRadius: 4, background: "#122c42", color: "#fff" }}>Thử lại</button>
      </body>
    </html>
  );
}
