import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getSupabase } from "@/lib/supabase";
import type { CmsRecord } from "./config";

/** Nhãn cache nội dung công khai; admin lưu xong thì /api/admin/revalidate xóa cache này. */
export const CMS_TAG = "cms";
// Quá 60 giây thì tải lại ở nền. Supabase lỗi lúc tải lại thì khách vẫn xem bản gần nhất.
const options = { revalidate: 60, tags: [CMS_TAG] };

const loadRecords = unstable_cache(
  async (): Promise<CmsRecord[]> => {
    const sb = getSupabase()!;
    const all: CmsRecord[] = [];
    for (let n = 0; ; n += 500) {
      const { data, error } = await sb
        .from("cms_records")
        .select("id,kind,title,slug,status,data,version,deleted_at,created_at,updated_at")
        .eq("status", "published")
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .order("id")
        .range(n, n + 499);
      if (error) throw new Error(`Không tải được CMS: ${error.message}`);
      all.push(...(data as CmsRecord[]));
      if (data.length < 500) return all;
    }
  },
  ["cms-records"],
  options,
);
export const publicRecords = cache(async (): Promise<CmsRecord[]> =>
  getSupabase() ? loadRecords() : [],
);
const loadPaths = unstable_cache(
  async (): Promise<string[]> => {
    const sb = getSupabase()!;
    const paths: string[] = [];
    for (let n = 0; ; n += 500) {
      const { data, error } = await sb
        .from("cms_routes")
        .select("path")
        .not("record_id", "is", null)
        .order("path")
        .range(n, n + 499);
      if (error) throw new Error(error.message);
      data.forEach((r) => paths.push(r.path));
      if (data.length < 500) return paths;
    }
  },
  ["cms-paths"],
  options,
);
export const claimedPaths = cache(
  async () => new Set<string>(getSupabase() ? await loadPaths() : []),
);
export const sliderConfigured = cache(async () => {
  if (!getSupabase()) return false;
  return unstable_cache(
    async () => {
      const { data, error } = await getSupabase()!.rpc("cms_module_configured", {
        module_kind: "slider",
      });
      if (error) throw new Error(error.message);
      return !!data;
    },
    ["cms-slider"],
    options,
  )();
});
export async function publicRecord(kind: string, slug?: string) {
  return (await publicRecords()).find(
    (r) => r.kind === kind && (!slug || r.slug === slug),
  );
}
