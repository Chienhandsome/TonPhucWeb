export function safeUrl(value: unknown) {
  if (typeof value !== "string") return "";
  return /^(https?:\/\/|\/[^/]|tel:|mailto:)/i.test(value) ? value : "";
}
// Cả hai hàm trả về thông báo lỗi, hoặc "" khi hợp lệ (kể cả để trống).
export function schemaJsonError(value: unknown) {
  if (value == null || (typeof value === "string" && !value.trim())) return "";
  if (typeof value === "string")
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") return "";
    } catch {
      return "Schema JSON không đúng cú pháp JSON. Hãy sửa lại hoặc để trống.";
    }
  return "Schema JSON phải là một đối tượng { … } hoặc mảng [ … ].";
}
export function mapEmbedUrlError(value: unknown) {
  if (value == null || (typeof value === "string" && !value.trim())) return "";
  const invalid =
    "Link nhúng bản đồ phải bắt đầu bằng https://www.google.com/maps/embed.";
  if (typeof value !== "string") return invalid;
  const text = value.trim();
  if (/<iframe/i.test(text))
    return "Link nhúng bản đồ: chỉ dán phần link trong src, không dán cả thẻ <iframe>.";
  if (!text.startsWith("https://www.google.com/maps/embed")) return invalid;
  try {
    const url = new URL(text);
    return url.protocol === "https:" &&
      url.host === "www.google.com" &&
      (url.pathname === "/maps/embed" ||
        url.pathname.startsWith("/maps/embed/"))
      ? ""
      : invalid;
  } catch {
    return invalid;
  }
}
export function schemaTypes(value: any): Set<string> {
  const types = new Set<string>();
  const walk = (v: any) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    const t = v["@type"];
    (Array.isArray(t) ? t : [t])
      .filter((x) => typeof x === "string")
      .forEach((x) => types.add(x));
    if (v["@graph"]) walk(v["@graph"]);
  };
  walk(value);
  return types;
}
export function preferredSchema(custom: string | undefined, generated: any[]) {
  if (!custom?.trim()) return generated;
  const parsed = JSON.parse(custom);
  const types = schemaTypes(parsed);
  return [
    ...generated.filter(
      (item) => !Array.from(schemaTypes(item)).some((type) => types.has(type)),
    ),
    parsed,
  ];
}
