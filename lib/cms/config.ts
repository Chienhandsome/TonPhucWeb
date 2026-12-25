export type CmsRecord = {
  id: string;
  kind: string;
  title: string;
  slug: string;
  status: "draft" | "published" | "hidden";
  data: Record<string, any>;
  version: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};
export type Field = {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "checkbox"
    | "image"
    | "gallery"
    | "blocks"
    | "specs"
    | "select"
    | "tags"
    | "date"
    | "groups";
  options?: [string, string][];
  relation?: string;
  help?: string;
  requires?: string; // ô này chỉ có tác dụng khi ô kia đang bật
  homeOnly?: boolean; // chỉ hiện trong form SEO của trang chủ
};
export type Module = {
  kind: string;
  label: string;
  route: string;
  fields: Field[];
  seo?: boolean;
  singleton?: boolean;
  fixedSlug?: string;
  noDraft?: boolean;
};
const f = (
  key: string,
  label: string,
  type: Field["type"] = "text",
  extra: Partial<Field> = {},
): Field => ({ key, label, type, ...extra });
const blocks = [
  f("excerpt", "Mô tả ngắn", "textarea"),
  f("blocks", "Nội dung", "blocks"),
];
const image = [
  f("image", "Ảnh chính / ảnh bìa", "image"),
  f("image_alt", "Mô tả ảnh (alt)"),
  f("gallery", "Ảnh phụ", "gallery"),
];
const order = [
  f("sort_order", "Thứ tự hiển thị", "number", {
    help: "Số nhỏ hiện trước, số lớn hiện sau. Để trống hoặc để 0 nếu không cần sắp xếp.",
  }),
  f("featured", "Nổi bật", "checkbox"),
];
export const modules: Module[] = [
  {
    kind: "product",
    route: "san-pham",
    label: "Sản phẩm",
    seo: true,
    fields: [
      f("category_id", "Danh mục cấp 1", "select", {
        relation: "product_category",
      }),
      f("secondary_category_id", "Danh mục cấp 2", "select", {
        relation: "product_category",
      }),
      f("sku", "Mã sản phẩm (SKU)"),
      f("brand", "Thương hiệu"),
      f("origin", "Xuất xứ"),
      f("stock_status", "Trạng thái kho", "select", {
        options: [
          ["contact", "Liên hệ"],
          ["available", "Còn hàng"],
          ["unavailable", "Hết hàng"],
        ],
      }),
      ...blocks,
      f("functions", "Chức năng", "blocks"),
      f("origin_content", "Xuất xứ — nội dung gốc", "blocks"),
      f("packaging", "Quy cách", "blocks"),
      f("specs", "Thông số kỹ thuật", "specs"),
      ...image,
      f("tag_ids", "Tags", "tags", { relation: "tag" }),
      ...order,
    ],
  },
  {
    kind: "product_category",
    route: "danh-muc",
    label: "Danh mục sản phẩm",
    seo: true,
    noDraft: true,
    fields: [
      f("parent_id", "Danh mục cha (trống = cấp 1)", "select", {
        relation: "product_category",
      }),
      ...blocks,
      f("image", "Ảnh danh mục", "image"),
      ...order,
    ],
  },
  {
    kind: "article",
    route: "bai-viet",
    label: "Bài viết",
    seo: true,
    fields: [
      f("author", "Tác giả"),
      f("published_at", "Ngày đăng", "date", {
        help: "Bài mới để trống thì tự lấy ngày xuất bản lần đầu. Bài cũ để trống thì không hiện ngày.",
      }),
      ...blocks,
      ...image,
      ...order,
    ],
  },
  {
    kind: "article_category",
    route: "chuyen-muc",
    label: "Chuyên mục bài viết",
    seo: true,
    noDraft: true,
    fields: [...blocks, ...order],
  },
  {
    kind: "tag",
    route: "tags",
    label: "Tags",
    seo: true,
    noDraft: true,
    fields: [f("url", "Link"), ...order],
  },
  {
    kind: "page",
    route: "trang",
    label: "Trang tĩnh",
    seo: true,
    noDraft: true,
    fields: [
      ...blocks,
      f("image", "Ảnh cửa hàng", "image"),
      f("maps_url", "Link chỉ đường Google Maps"),
      f("link_groups", "Nhóm liên kết footer", "groups"),
      f("copyright", "Bản quyền"),
    ],
  },
  {
    kind: "company",
    route: "cong-ty",
    label: "Thông tin công ty",
    singleton: true,
    fixedSlug: "company",
    noDraft: true,
    fields: [
      f("name", "Tên công ty đầy đủ"),
      f("name_en", "Tên tiếng Anh"),
      f("tax_code", "Mã số thuế"),
      f("address", "Địa chỉ", "textarea"),
      f("address_en", "Địa chỉ tiếng Anh", "textarea"),
      f("phone", "Hotline gọi điện (chỉ số)"),
      f("phoneDisplay", "Hotline hiển thị"),
      f("mobile", "Số di động"),
      f("zalo_number", "Số Zalo"),
      f("landline", "Điện thoại bàn"),
      f("email", "Email"),
      f("website", "Website"),
      f("opening_hours", "Giờ mở cửa"),
      f("map_embed_url", "Link nhúng bản đồ", "text", {
        help: "Chỉ dán phần link trong src của mã nhúng Google Maps, không dán cả thẻ iframe.",
      }),
      f("favicon", "Favicon (.ico)", "image"),
      f("schema_json", "Schema JSON (tùy chọn)", "textarea"),
    ],
  },
  {
    kind: "social",
    route: "lien-ket",
    label: "Liên kết mạng xã hội",
    noDraft: true,
    fields: [
      f("url", "Địa chỉ liên kết"),
      f("icon", "Icon (tên hoặc ảnh)"),
      ...order,
    ],
  },
  {
    kind: "slider",
    route: "banner",
    label: "Slider trang chủ",
    noDraft: true,
    fields: [
      f("image", "Ảnh slider — gợi ý 1366×453", "image"),
      f("image_alt", "Mô tả ảnh"),
      f("description", "Chú thích", "textarea"),
      f("href", "Link đích"),
      f("button_label", "Chữ trên nút (trống = Xem ngay)"),
      ...order,
    ],
  },
  {
    kind: "slider_settings",
    route: "cai-dat-slider",
    label: "Banner và hiệu ứng",
    singleton: true,
    fixedSlug: "slider",
    noDraft: true,
    fields: [
      f("motion", "Bật hiệu ứng trang web", "checkbox", {
        help: "Công tắc tổng. Tắt ô này thì mọi hiệu ứng trên trang khách xem đều dừng, banner cũng không tự chuyển.",
      }),
      f("motion_reveal", "Hiện dần khi cuộn", "checkbox", {
        requires: "motion",
        help: "Trang chủ, giới thiệu, tin tức và phần sản phẩm cùng loại.",
      }),
      f("motion_cards", "Thẻ, ảnh và nút", "checkbox", {
        requires: "motion",
        help: "Thẻ nhấc nhẹ và ảnh phóng nhẹ khi rê chuột, nút lún nhẹ khi bấm.",
      }),
      f("motion_panels", "Form, menu và khung chat", "checkbox", {
        requires: "motion",
        help: "Mở ra mượt; gửi yêu cầu báo giá xong thì vẽ dấu tích.",
      }),
      f("motion_mascot", "Bé Ga Lạnh vẫy chào", "checkbox", {
        requires: "motion",
      }),
      f("motion_banner_zoom", "Ảnh banner phóng chậm", "checkbox", {
        requires: "motion",
        help: "Ảnh lớn thêm 3% trong lúc hiện. Có thể che mất chữ in sát mép ảnh.",
      }),
      f("motion_call", "Nút Gọi gây chú ý", "checkbox", {
        requires: "motion",
        help: "Vòng sáng lan ra 2 lần, chỉ một lần mỗi lượt khách vào web.",
      }),
      f("autoplay", "Banner tự chuyển", "checkbox", { requires: "motion" }),
      f("delay", "Banner tự chuyển sau (giây)", "number"),
    ],
  },
  {
    kind: "system_image",
    route: "anh-he-thong",
    label: "Ảnh hệ thống",
    noDraft: true,
    fields: [
      f("image", "File ảnh", "image"),
      f("image_alt", "Mô tả ảnh"),
      f("background_color", "Màu nền footer"),
    ],
  },
  {
    kind: "seo",
    route: "seo",
    label: "Cài đặt SEO",
    seo: true,
    noDraft: true,
    fields: [
      f("excerpt", "Mô tả ngắn", "textarea"),
      f("image", "Ảnh chia sẻ", "image"),
      f("image_alt", "Alt ảnh", "text", {
        homeOnly: true,
        help: "Mô tả bức ảnh hiện ra khi chia sẻ đường link trang chủ lên Facebook hoặc Zalo.",
      }),
      f("h1", "Tiêu đề H1", "text", {
        homeOnly: true,
        help: "Tiêu đề lớn nhất, hiện ngay dưới banner trang chủ. Để trống thì không hiện.",
      }),
      f("h2", "Tiêu đề H2", "text", {
        homeOnly: true,
        help: "Tiêu đề vừa, hiện dưới banner, sau H1. Để trống thì không hiện.",
      }),
      f("h3", "Tiêu đề H3", "text", {
        homeOnly: true,
        help: "Tiêu đề nhỏ, hiện dưới banner, sau H2. Để trống thì không hiện.",
      }),
      f("google_verification", "Mã xác minh Google (chỉ trang chủ)"),
      f("bing_verification", "Mã xác minh Bing (chỉ trang chủ)"),
      ...order,
    ],
  },
  {
    kind: "redirect",
    route: "chuyen-huong",
    label: "Chuyển hướng URL",
    noDraft: true,
    fields: [
      f("from", "URL cũ (/duong-dan-cu)"),
      f("to", "URL mới (/duong-dan-moi)"),
    ],
  },
];
export const seoFields: Field[] = [
  f("seo_title", "Tiêu đề SEO"),
  f("seo_keywords", "Keywords (giữ nguyên chuỗi)"),
  f("seo_description", "Mô tả SEO", "textarea"),
  f("schema_json", "Schema JSON (tùy chọn)", "textarea"),
];
export const systemSlots = [
  ["seal", "Con dấu — PNG 215×215"],
  ["logo", "Logo — 180×130"],
  ["footer-logo", "Logo footer"],
  ["mobile-banner", "Banner mobile — 750×138"],
  ["banner-background", "Nền banner — 1366×158"],
  ["footer-background", "Nền footer — 483×406"],
] as const;
export function homeHeadings(data?: Record<string, any>) {
  const text = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";
  return { h1: text(data?.h1), h2: text(data?.h2), h3: text(data?.h3) };
}
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export function normalize(value: string) {
  return slugify(value).replace(/-/g, " ");
}
export function publicPath(r: Pick<CmsRecord, "kind" | "slug">) {
  return r.kind === "article"
    ? `/bai-viet/${r.slug}`
    : r.kind === "article_category"
      ? `/chuyen-muc/${r.slug}`
      : r.kind === "tag"
        ? `/tag/${r.slug}`
        : `/${r.slug}`;
}
const hasText = (blocks: unknown) =>
  Array.isArray(blocks) &&
  blocks.some(
    (b) =>
      b?.text?.trim?.() ||
      b?.value?.trim?.() ||
      b?.rows?.some?.((row: string[]) => row.some((cell) => cell?.trim())),
  );
/** Sản phẩm chưa có mô tả nào thì chưa hiện cho khách (quyết định 23/12/2026). */
export function hasDescription(data: Record<string, any> = {}) {
  return !!(
    (typeof data.excerpt === "string" && data.excerpt.trim()) ||
    ["blocks", "functions", "origin_content", "specs"].some((key) =>
      hasText(data[key]),
    )
  );
}
// Bài tạo trước mốc này nhập từ web cũ, chưa biết ngày gốc nên không tự điền.
const AUTO_DATE_FROM = Date.parse("2026-12-23T00:00:00+07:00");
/** Bài mới tự lấy ngày xuất bản lần đầu (giờ Việt Nam). Các trường hợp khác giữ nguyên dữ liệu. */
export function withPublishDate(
  data: Record<string, any>,
  record: Partial<Pick<CmsRecord, "kind" | "status" | "created_at">>,
  nextStatus: string,
  now = Date.now(),
) {
  if (
    record.kind !== "article" ||
    nextStatus !== "published" ||
    record.status === "published" ||
    data.published_at ||
    (record.created_at && Date.parse(record.created_at) < AUTO_DATE_FROM)
  )
    return data;
  return {
    ...data,
    published_at: new Date(now + 7 * 3600_000).toISOString().slice(0, 16),
  };
}
export function publicationErrors(
  r: Pick<CmsRecord, "title" | "slug" | "kind" | "data">,
) {
  const errors: string[] = [];
  if (!r.title.trim()) errors.push("Thiếu tiêu đề");
  if (!r.slug) errors.push("Thiếu đường dẫn trên web");
  if (["product", "article", "slider"].includes(r.kind) && !r.data.image)
    errors.push("Thiếu ảnh chính");
  if (r.kind === "product" && !r.data.category_id)
    errors.push("Thiếu danh mục cấp 1");
  return errors;
}
export function recordWarnings(r: Pick<CmsRecord, "kind" | "data">) {
  const out = [];
  if (["product", "article"].includes(r.kind)) {
    if (!r.data.image) out.push("Thiếu ảnh");
    if (r.kind === "product" && !r.data.category_id) out.push("Thiếu danh mục");
    if (r.kind === "product" && !hasDescription(r.data))
      out.push("Chưa có mô tả, khách chưa thấy");
    else if (!r.data.excerpt) out.push("Thiếu mô tả ngắn");
  }
  const len = (r.data.seo_description || "").length;
  if (len && len < 68) out.push("Mô tả SEO ngắn hơn 68 ký tự");
  if (len > 170) out.push("Mô tả SEO dài hơn 170 ký tự");
  return out;
}
