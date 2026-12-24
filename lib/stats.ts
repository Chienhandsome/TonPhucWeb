// Thống kê ẩn danh: chỉ nhận loại lượt và đường dẫn, không nhận gì về người xem.
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|facebookexternalhit/i;

export function parseHit(body: any, userAgent: string): { kind: "view" | "call" | "zalo"; path: string } | null {
  if (!userAgent || BOT.test(userAgent)) return null;
  const { kind, path } = body || {};
  if (!["view", "call", "zalo"].includes(kind) || typeof path !== "string") return null;
  if (path.length > 200 || !/^\/[a-zA-Z0-9/_-]*$/.test(path) || /^\/(admin|api)(\/|$)/.test(path)) return null;
  return { kind, path: path.replace(/\/+$/, "") || "/" };
}
