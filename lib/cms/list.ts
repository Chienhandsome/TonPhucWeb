type Sortable = {
  id: string;
  updated_at: string;
  data: Record<string, any>;
};
const orderOf = (r: Sortable) => Number(r.data.sort_order || 0) || 0;
const timeOf = (r: Sortable) => Date.parse(r.updated_at) || 0;
// Cùng quy tắc với trang công khai: số nhỏ trước, trùng số thì mới sửa đứng trước.
export function sortByOrder<T extends Sortable>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => orderOf(a) - orderOf(b) || timeOf(b) - timeOf(a),
  );
}
export function categoryTree<T extends Sortable>(rows: T[]): T[] {
  const sorted = sortByOrder(rows);
  const ids = new Set(sorted.map((r) => r.id));
  // Mục mất danh mục cha vẫn phải nhìn thấy được để sửa.
  return sorted
    .filter((r) => !r.data.parent_id || !ids.has(r.data.parent_id))
    .flatMap((r) => [r, ...sorted.filter((c) => c.data.parent_id === r.id)]);
}
// Trả về null khi không hợp lệ; value = null khi để trống.
export function parseSortOrder(text: string): { value: number | null } | null {
  const trimmed = text.trim();
  if (!trimmed) return { value: null };
  const value = Number(trimmed);
  return /^\d+$/.test(trimmed) && Number.isSafeInteger(value)
    ? { value }
    : null;
}
export type BatchResult<T> = {
  done: T[];
  skipped: T[];
  failed: { item: T; reason: string }[];
};
export async function runBatch<T>(
  items: T[],
  work: (item: T) => Promise<void>,
  skip: (item: T) => boolean = () => false,
) {
  const result: BatchResult<T> = { done: [], skipped: [], failed: [] };
  for (const item of items) {
    if (skip(item)) {
      result.skipped.push(item);
      continue;
    }
    try {
      await work(item);
      result.done.push(item);
    } catch (e: any) {
      result.failed.push({ item, reason: e?.message || String(e) });
    }
  }
  return result;
}
export function batchReport<T extends { title: string }>(
  doneLabel: string,
  { done, skipped, failed }: BatchResult<T>,
) {
  const names = (items: T[]) => items.map((r) => `“${r.title}”`).join(", ");
  const lines = [
    `${doneLabel}: ${done.length} mục${done.length ? ` — ${names(done)}` : ""}.`,
  ];
  if (skipped.length)
    lines.push(`Không đổi: ${skipped.length} mục — ${names(skipped)}.`);
  if (failed.length)
    lines.push(
      `Chưa thành công: ${failed.length} mục (vẫn được tick):`,
      ...failed.map((f) => `• “${f.item.title}”: ${f.reason}`),
    );
  return lines.join("\n");
}
