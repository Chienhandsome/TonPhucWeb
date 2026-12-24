import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/cms/server";
import CmsContent from "@/components/CmsContent";
import ProductDetail from "@/components/ProductDetail";
import { getCatalog, toProduct } from "@/lib/catalog";
import { hasDescription } from "@/lib/cms/config";
export const dynamic = "force-dynamic";
export default async function Preview(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  let sb;
  try {
    ({ sb } = await requireAdmin());
  } catch {
    return (
      <section className="cms-login">
        <h1>Cần đăng nhập quản trị</h1>
        <p>
          Chỉ quản trị viên được xem bản nháp. Đăng nhập ở cùng trình duyệt rồi
          mở lại trang này.
        </p>
        <a href="/admin">Đăng nhập</a>
      </section>
    );
  }
  const { data, error } = await sb
    .from("cms_records")
    .select("*")
    .eq("id", params.id)
    .single();
  if (error || !data) notFound();
  let parent;
  if (data.kind === "product" && data.data.category_id) {
    const { data: category } = await sb
      .from("cms_records")
      .select("slug")
      .eq("id", data.data.category_id)
      .maybeSingle();
    parent = category
      ? (await getCatalog()).findCategory(category.slug)
      : undefined;
  }
  return (
    <div className="cms-root">
      <div className="cms-workspace">
        <p className="cms-note">
          Xem trước bản đã lưu ·{" "}
          {data.status === "published"
            ? "Đã xuất bản"
            : data.status === "draft"
              ? "Bản nháp"
              : "Đang ẩn"}{" "}
          · Khách không có quyền truy cập URL xem trước này.
          {data.kind === "product" &&
            !hasDescription(data.data) &&
            " Sản phẩm chưa có mô tả nên khách chưa thấy trên web."}
        </p>
        {data.kind === "product" ? (
          <ProductDetail
            product={toProduct(data, parent?.slug || "")}
            parent={parent || undefined}
            data={data.data}
            imageAlt={data.data.image_alt}
          />
        ) : (
          <CmsContent record={data} />
        )}
      </div>
    </div>
  );
}
