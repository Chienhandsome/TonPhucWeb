// Hàm thuần cho bản nháp AI: dùng được ở cả server, trình duyệt và test.
import { slugify } from "@/lib/cms/config";
import type { Draft } from "./draft";

/** Chuyên mục hoặc tag đã có trong CMS. */
export type Term = { id: string; title: string };
export type Taxonomy = { categories: Term[]; tags: Term[] };

/** Cắt ở ranh giới từ, không vượt quá max ký tự. */
export function cutWords(text: string, max: number) {
  if (text.length <= max) return text;
  const space = text.slice(0, max + 1).lastIndexOf(" ");
  return text.slice(0, Math.max(space, 0)).replace(/[\s,;:|–—-]+$/, "");
}

/** Giữ 68–170 ký tự khi có thể; không bao giờ chèn thêm chữ. */
export function seoDescription(description: string, excerpt: string) {
  const own = cutWords(description, 170);
  if (own.length >= 68) return own;
  const fallback = cutWords(excerpt, 170);
  return fallback.length >= 68 ? fallback : own;
}

const key = (name: string) =>
  name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Chỉ giữ tên khớp với mục đã có; không tạo mục mới, không trùng lặp. */
export function matchTerms(names: unknown, terms: Term[], max: number) {
  const found: { id: string; name: string }[] = [];
  for (const name of Array.isArray(names) ? names : []) {
    if (typeof name !== "string") continue;
    const term = terms.find((t) => key(t.title) === key(name));
    if (term && !found.some((f) => f.id === term.id))
      found.push({ id: term.id, name: term.title });
    if (found.length === max) break;
  }
  return found;
}

export const filled = (block: any) =>
  !!(
    block.text?.trim() ||
    block.src ||
    block.rows?.some((row: string[]) => row.some((cell) => cell?.trim()))
  );

const SEO_KEYS = ["seo_title", "seo_description", "seo_keywords"] as const;

export function applyDraft(
  form: any,
  draft: Draft,
  mode: "fill" | "append" | "replace",
  autoSlug: boolean,
) {
  const replace = mode === "replace";
  const current = form.data.blocks || [];
  const title = replace || !form.title.trim() ? draft.title : form.title;
  const data = {
    ...form.data,
    excerpt:
      replace || !form.data.excerpt?.trim() ? draft.excerpt : form.data.excerpt,
    blocks: replace
      ? [
          ...draft.blocks,
          ...current.filter((b: any) => b.type === "image" && b.src),
        ]
      : [...current.filter(filled), ...draft.blocks],
  };
  // Gợi ý rỗng không xóa giá trị đang có.
  for (const field of SEO_KEYS)
    if (draft[field] && (replace || !form.data[field]?.trim()))
      data[field] = draft[field];
  if (draft.category && !data.category_id) data.category_id = draft.category.id;
  if (draft.tags.length)
    data.tag_ids = Array.from(
      new Set([...(data.tag_ids || []), ...draft.tags.map((t) => t.id)]),
    );
  return {
    ...form,
    title,
    ...(title !== form.title && autoSlug ? { slug: slugify(title) } : {}),
    data,
  };
}

/** Phần của form mà bản nháp có thể đổi, để hoàn tác. */
export function snapshotDraft(form: any) {
  const data: Record<string, any> = {};
  for (const field of [
    "excerpt",
    "blocks",
    ...SEO_KEYS,
    "category_id",
    "tag_ids",
  ])
    data[field] = form.data[field];
  return { title: form.title, slug: form.slug, data };
}

export function undoDraft(
  form: any,
  before: ReturnType<typeof snapshotDraft>,
) {
  return {
    ...form,
    title: before.title,
    slug: before.slug,
    data: { ...form.data, ...before.data },
  };
}
