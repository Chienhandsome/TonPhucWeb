// Hàm thuần: đổi đường dẫn của nội dung đang hiển thị thì địa chỉ cũ phải dẫn sang địa chỉ mới.
import type { CmsRecord } from "./config";

type Redirect = Pick<CmsRecord, "id" | "kind" | "title" | "slug" | "data"> & {
  deleted_at?: string | null;
};
/**
 * Database không nhận chuỗi chuyển hướng, nên các chuyển hướng đang trỏ vào địa chỉ cũ
 * phải trỏ thẳng sang địa chỉ mới trước, rồi mới thêm chuyển hướng cho địa chỉ cũ.
 */
export function redirectChanges<T extends Redirect>(
  from: string,
  to: string,
  records: T[],
) {
  const active = records.filter((r) => r.kind === "redirect" && !r.deleted_at);
  return {
    blocked: active.find((r) => r.data.from === to),
    updates: active
      .filter((r) => r.data.to === from)
      .map((r) => ({ ...r, data: { ...r.data, to } })),
    create: {
      kind: "redirect",
      title: `Đổi đường dẫn ${from}`,
      slug: `doi-${from.replace(/^\//, "").replace(/[^a-z0-9]+/g, "-")}`,
      status: "published",
      data: { from, to },
    },
  };
}
