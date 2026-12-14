import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  pageMetadata,
} from "@/lib/seo";
import { publicRecord } from "./public";
export async function cmsMetadata(kind: string, slug: string, path: string) {
  const r = await publicRecord(kind, slug);
  if (!r) return null;
  // Trang chủ: không lấy tên bản ghi trong admin làm tiêu đề/mô tả công khai.
  const home = kind === "seo" && slug === "trang-chu";
  const text = (value: any) =>
    home && typeof value === "string" ? value.trim() : value;
  const description = text(r.data.seo_description);
  const base = pageMetadata({
    title: text(r.data.seo_title) || (home ? DEFAULT_TITLE : r.title),
    description:
      description ||
      text(r.data.excerpt) ||
      (home ? DEFAULT_DESCRIPTION : r.title),
    imageAlt: home ? text(r.data.image_alt) : undefined,
    path,
    image: r.data.image,
    type:kind==='article'?'article':'website',
  });
  return {
    ...base,
    keywords: r.data.seo_keywords || "",
    ...(description
      ? {
          description,
          openGraph: { ...base.openGraph, description },
          twitter: { ...base.twitter, description },
        }
      : {}),
  };
}
