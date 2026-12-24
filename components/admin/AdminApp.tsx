"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {OrganizationIcon as Building2, ExpandIcon as ChevronDown, CollapseIcon as ChevronUp, RedoIcon as CornerUpRight, DatabaseIcon as Database, ExternalIcon as ExternalLink, GlobeIcon as Globe, DocumentIcon as FileText, TreeStructureIcon as FolderTree, OpenedFolderIcon as Folders, ClockIcon as History, PictureIcon as ImageIcon, AddImageIcon as ImagePlus, StackOfPhotosIcon as Images, StatisticsIcon as LayoutDashboard, NewsIcon as Newspaper, PackageIcon as Package, SearchIcon as Search, ShareIcon as Share2, SupportIcon as Support, BookmarkIcon as Tag, FullTrashIcon as Trash2, BusinessmanIcon as UserRound, type FlatIcon} from '@/components/FlatIcons';
import { useRouter, useSearchParams } from "next/navigation";
import { cmsBrowser } from "@/lib/cms/browser";
import { getSupabase } from "@/lib/supabase";
import {
  CmsRecord,
  modules,
  hasDescription,
  normalize,
  recordWarnings,
  withPublishDate,
} from "@/lib/cms/config";
import RecordEditor from "./RecordEditor";
import MediaLibrary from "./MediaLibrary";
import ChatLeads from "./ChatLeads";
import SiteStatsReport from "./SiteStatsReport";
import { BulkBar, RowControls, RowPick } from "./ListActions";
import {
  batchReport,
  categoryTree,
  runBatch,
  sortByOrder,
} from "@/lib/cms/list";
import dynamic from "next/dynamic";
const DataTools = dynamic(() => import("./DataTools"), {
  ssr: false,
  loading: () => <p>Đang tải công cụ dữ liệu…</p>,
});
const extras = [
  ["thu-vien", "Thư viện ảnh"],
  ["thung-rac", "Thùng rác"],
  ["khach-de-lai", "Khách để lại thông tin"],
  ["thong-ke", "Lượt truy cập"],
  ["du-lieu", "Sao lưu và nhập dữ liệu"],
  ["nhat-ky", "Nhật ký"],
  ["tai-khoan", "Tài khoản"],
];
const navIcons: Record<string, FlatIcon> = {
  "san-pham": Package,
  "danh-muc": FolderTree,
  "bai-viet": Newspaper,
  "chuyen-muc": Folders,
  tags: Tag,
  trang: FileText,
  banner: Images,
  "anh-he-thong": ImageIcon,
  "thu-vien": ImagePlus,
  "thung-rac": Trash2,
  "cong-ty": Building2,
  "lien-ket": Share2,
  seo: Search,
  "chuyen-huong": CornerUpRight,
  "khach-de-lai": Support,
  "thong-ke": Globe,
  "du-lieu": Database,
  "nhat-ky": History,
  "tai-khoan": UserRound,
};
const settingKinds = ["company", "social", "seo", "redirect"];
// Cấu hình hệ thống: máy chủ không cho đưa vào thùng rác.
const noTrashKinds = [
  "page",
  "seo",
  "system_image",
  "company",
  "slider_settings",
];
// Bộ lọc "Cần bổ sung"; các ô ở Tổng quan mở thẳng danh sách đã lọc.
const needs: Record<string, [string, (r: CmsRecord) => boolean]> = {
  image: ["Chưa có ảnh", (r) => !r.data.image],
  description: [
    "Chưa có mô tả (khách chưa thấy)",
    (r) => r.kind === "product" && !hasDescription(r.data),
  ],
  seo: [
    "Thiếu tiêu đề hoặc mô tả SEO",
    (r) => !r.data.seo_title || !r.data.seo_description,
  ],
};
const settingExtras = ["nhat-ky", "tai-khoan"];
const isSettingSection = (section: string) =>
  settingExtras.includes(section) ||
  modules.some((m) => m.route === section && settingKinds.includes(m.kind));
export default function AdminApp(props:{section?:string;allowRecovery?:boolean}) {
  if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY))return <section className="cms-login"><h1>Chưa cấu hình Supabase</h1><p>Thiết lập biến môi trường theo .env.example trước khi đăng nhập quản trị.</p></section>;
  return <AdminWorkspace {...props}/>;
}
function AdminWorkspace({
  section = "tong-quan",
  allowRecovery = false,
}: {
  section?: string;
  allowRecovery?: boolean;
}) {
  const router = useRouter(),
    params = useSearchParams();
  const [user, setUser] = useState<any>(null),
    [checking, setChecking] = useState(true),
    [records, setRecords] = useState<CmsRecord[]>([]),
    [editing, setEditing] = useState<Partial<CmsRecord> | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [need, setNeed] = useState(""),
    [newLeads, setNewLeads] = useState<number | null>(null),
    [actors, setActors] = useState<Record<string, string>>({}),
    [category, setCategory] = useState(""),
    [secondary, setSecondary] = useState(""),
    [featured, setFeatured] = useState(false),
    [alpha, setAlpha] = useState(false),
    [page, setPage] = useState(1),
    [audit, setAudit] = useState<any[]>([]),
    [menu, setMenu] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [resetMode, setResetMode] = useState(false),
    [settingsOpen, setSettingsOpen] = useState(() => isSettingSection(section));
  const navRef = useRef<HTMLElement>(null);
  const module = modules.find((m) => m.route === section);
  const [moveFrom, setMoveFrom] = useState<CmsRecord | null>(null),
    [moveTo, setMoveTo] = useState("");
  const [selected, setSelected] = useState<string[]>([]),
    [savingIds, setSavingIds] = useState<string[]>([]),
    [bulkRunning, setBulkRunning] = useState(false);
  // Ref khóa ngay lập tức, không đợi React vẽ lại.
  const savingRef = useRef(new Set<string>()),
    bulkRef = useRef(false),
    loadSeq = useRef(0),
    latestLoad = useRef<Promise<void> | undefined>(undefined);
  const fetchRecords = useCallback(async () => {
    const sb = cmsBrowser();
    const all: CmsRecord[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await sb
        .from("cms_records")
        .select("*")
        .order("updated_at", { ascending: false })
        .order("id")
        .range(from, from + 499);
      if (error) throw error;
      all.push(...data);
      if (data.length < 500) break;
    }
    return all;
  }, []);
  // Nhiều dòng có thể lưu cùng lúc: chỉ nhận kết quả của lần tải mới nhất.
  const load = useCallback((): Promise<void> => {
    const seq = ++loadSeq.current;
    // Lần đầu là mở trang; các lần sau là vừa lưu xong, báo web bỏ bản lưu tạm để khách thấy ngay.
    // Lỗi thì không sao: trang công khai tự cập nhật sau khoảng một phút.
    if (seq > 1) fetch("/api/admin/revalidate", { method: "POST" }).catch(() => {});
    const run: Promise<void> = fetchRecords().then((all) => {
      if (seq !== loadSeq.current) return latestLoad.current;
      setRecords(all);
    });
    latestLoad.current = run;
    return run;
  }, [fetchRecords]);
  useEffect(() => {
    const sb = cmsBrowser();
    const initialize = async () => {
      let result = await sb.auth.getUser();
      if (!result.data.user) {
        const legacy = await getSupabase()?.auth.getSession();
        if (legacy?.data.session) {
          await sb.auth.setSession({
            access_token: legacy.data.session.access_token,
            refresh_token: legacy.data.session.refresh_token,
          });
          result = await sb.auth.getUser();
          if (result.data.user) {
            const ref = new URL(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
            ).hostname.split(".")[0];
            window.localStorage.removeItem(`sb-${ref}-auth-token`);
          }
        }
      }
      const { data, error } = result;
      if (data.user?.app_metadata?.role === "admin") {
        setUser(data.user);
        try {
          await load();
        } catch (e) {
          setMessage(e.message);
        }
      } else if (data.user) {
        await sb.auth.signOut();
        setMessage("Tài khoản chưa được cấp quyền quản trị.");
      } else if (error && params.get("authError"))
        setMessage("Liên kết xác thực không hợp lệ hoặc đã hết hạn.");
      setChecking(false);
    };
    initialize().catch((e) => {
      setMessage(e.message);
      setChecking(false);
    });
    const { data: listener } = sb.auth.onAuthStateChange((_event, session) => {
      if (!session) setUser(null);
    });
    return () => listener.subscription.unsubscribe();
  }, [load]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);
  useEffect(() => {
    setEditing(null);
    setPage(1);
    setQuery("");
    const search = new URLSearchParams(window.location.search);
    setStatus(search.get("status") || "");
    setNeed(search.get("need") || "");
    setCategory("");
    setSecondary("");
    setSelected([]);
    setMessage("");
    setMenu(false);
    setSettingsOpen(isSettingSection(section));
  }, [section]);
  useEffect(() => {
    navRef.current
      ?.querySelector(".active")
      ?.scrollIntoView({ block: "nearest" });
  }, [section, user, settingsOpen, menu]);
  useEffect(() => {
    if (!user || section !== "tong-quan") return;
    // Chưa có bảng khách hoặc lỗi mạng thì chỉ ẩn ô này, không chặn trang Tổng quan.
    cmsBrowser()
      .from("chat_leads")
      .select("id", { count: "exact", head: true })
      .eq("status", "new")
      .then(({ count, error }) => setNewLeads(error ? null : count || 0));
  }, [user, section]);
  // Mỗi địa chỉ ?new / ?edit chỉ mở form một lần: danh sách tải lại sau khi lưu
  // không được mở lại form khi địa chỉ chưa kịp đổi.
  const openedFrom = useRef("");
  useEffect(() => {
    if (!user) return;
    const id = params.get("edit");
    const isNew = params.get("new");
    if (!id && !isNew) {
      openedFrom.current = "";
      return;
    }
    const key = `${section}?${params.toString()}`;
    if (openedFrom.current === key) return;
    if (id) {
      const r = records.find((r) => r.id === id);
      if (!r) return;
      setEditing(r);
    } else setEditing({});
    openedFrom.current = key;
  }, [params, records, section, user]);
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function login(e: React.FormEvent) {
    e.preventDefault();
    await action(async () => {
      const sb = cmsBrowser();
      if (resetMode) {
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/admin/auth/callback`,
        });
        if (error) throw error;
        setMessage(
          "Nếu email hợp lệ, bạn sẽ nhận được liên kết đặt lại mật khẩu.",
        );
        return;
      }
      const { data, error } = await sb.auth.signInWithPassword({
        email,
        password,
      });
      setPassword("");
      if (error) throw new Error("Email hoặc mật khẩu chưa đúng");
      if (data.user?.app_metadata?.role !== "admin") {
        await sb.auth.signOut();
        throw new Error("Tài khoản chưa được cấp quyền quản trị.");
      }
      setUser(data.user);
      await load();
      router.replace("/admin");
    });
  }
  async function trash(r: CmsRecord, operation: string) {
    if (
      !confirm(
        `${operation === "restore" ? "Khôi phục" : operation === "purge" ? "Xóa vĩnh viễn" : "Đưa vào thùng rác"} “${r.title}”?`,
      )
    )
      return;
    if (
      operation === "purge" &&
      !confirm(
        "Xác nhận lần hai: không thể hoàn tác nếu không có bản sao lưu. Ảnh vẫn giữ trong thư viện.",
      )
    )
      return;
    await rowAction(
      r,
      () =>
        cmsBrowser().rpc("cms_trash", {
          item_id: r.id,
          expected_version: r.version,
          operation,
        }),
      "Đã hoàn thành.",
    );
  }
  const report = (text: string) =>
    setMessage((old) => (old ? `${old}\n${text}` : text));
  // Khóa theo từng dòng; không tự thử lại hay lấy phiên bản mới để ghi đè.
  async function rowAction(
    r: CmsRecord,
    work: () => PromiseLike<{ error: { message: string } | null }>,
    success?: string,
  ) {
    if (bulkRef.current || savingRef.current.has(r.id)) return false;
    savingRef.current.add(r.id);
    setSavingIds(Array.from(savingRef.current));
    setMessage("");
    let saved = false;
    try {
      const { error } = await work();
      if (error) throw error;
      saved = true;
      await load();
      if (success) report(success);
    } catch (e) {
      let text = saved
        ? `Đã lưu “${r.title}” nhưng không tải lại được danh sách: ${e.message}`
        : `Thao tác với “${r.title}” chưa thành công: ${e.message}`;
      if (!saved)
        try {
          await load();
        } catch {
          text += "\nKhông tải lại được danh sách. Hãy tải lại trang.";
        }
      report(text);
    } finally {
      savingRef.current.delete(r.id);
      setSavingIds(Array.from(savingRef.current));
    }
    return saved;
  }
  const saveRecord = (r: CmsRecord, changes: Partial<CmsRecord>) =>
    rowAction(r, () =>
      cmsBrowser().rpc("cms_save", { payload: { ...r, ...changes } }),
    );
  async function bulk(items: CmsRecord[], operation: "hide" | "show" | "trash") {
    if (bulkRef.current || savingRef.current.size || !items.length) return;
    const drafts = items.filter((r) => r.status === "draft").length;
    if (
      !confirm(
        operation === "trash"
          ? `Đưa ${items.length} mục đã chọn vào thùng rác?`
          : operation === "hide"
            ? `Ẩn ${items.length} mục đã chọn?`
            : `Hiện ${items.length} mục đã chọn?${drafts ? ` Trong đó ${drafts} bản nháp sẽ được đăng.` : ""}`,
      )
    )
      return;
    const target = operation === "hide" ? "hidden" : "published";
    bulkRef.current = true;
    setBulkRunning(true);
    setMessage("");
    try {
      const result = await runBatch(
        items,
        async (r) => {
          const { error } =
            operation === "trash"
              ? await cmsBrowser().rpc("cms_trash", {
                  item_id: r.id,
                  expected_version: r.version,
                  operation,
                })
              : await cmsBrowser().rpc("cms_save", {
                  payload: {
                    ...r,
                    status: target,
                    data: withPublishDate(r.data, r, target),
                  },
                });
          if (error) throw error;
        },
        (r) => operation !== "trash" && r.status === target,
      );
      setSelected(result.failed.map((f) => f.item.id));
      let text = batchReport(
        operation === "trash"
          ? "Đã đưa vào thùng rác"
          : operation === "hide"
            ? "Đã ẩn"
            : "Đã hiện",
        result,
      );
      try {
        await load();
      } catch (e) {
        text += `\nKhông tải lại được danh sách: ${e.message}`;
      }
      setMessage(text);
    } finally {
      bulkRef.current = false;
      setBulkRunning(false);
    }
  }
  const active = records.filter((r) => !r.deleted_at);
  if (checking)
    return (
      <div className="cms-login">
        <h1>Quản trị Tôn Phúc</h1>
        <p>Đang kiểm tra phiên đăng nhập…</p>
      </div>
    );
  if (!user)
    return (
      <div className="cms-login">
        <h1>{resetMode ? "Quên mật khẩu" : "Đăng nhập quản trị"}</h1>
        <p>Dành cho tài khoản đã được cấp quyền admin.</p>
        <form onSubmit={login}>
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          {!resetMode && (
            <label>
              Mật khẩu
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
          )}
          <button className="cms-primary" disabled={busy}>
            {busy
              ? "Đang xử lý…"
              : resetMode
                ? "Gửi liên kết đặt lại"
                : "Đăng nhập"}
          </button>
        </form>
        <button
          onClick={() => {
            setResetMode(!resetMode);
            setMessage("");
          }}
        >
          {resetMode ? "Trở lại đăng nhập" : "Quên mật khẩu?"}
        </button>
        <p role="alert" className="cms-error">
          {message}
        </p>
        <Link href="/">Về website</Link>
      </div>
    );
  let list = (
    section === "thung-rac"
      ? records.filter((r) => r.deleted_at)
      : active.filter((r) => r.kind === module?.kind)
  ).filter(
    (r) =>
      normalize(r.title).includes(normalize(query)) &&
      (!status || r.status === status) &&
      (!needs[need] || needs[need][1](r)) &&
      (!category ||
        r.data.category_id === category ||
        r.data.parent_id === category) &&
      (!secondary || r.data.secondary_category_id === secondary) &&
      (!featured || r.data.featured),
  );
  const sortable =
    section !== "thung-rac" &&
    !!module?.fields.some((f) => f.key === "sort_order");
  if (sortable)
    list =
      module.kind === "product_category" &&
      !query &&
      !status &&
      !need &&
      !category &&
      !secondary &&
      !featured
        ? categoryTree(list)
        : sortByOrder(list);
  if (alpha)
    list = [...list].sort((a, b) => a.title.localeCompare(b.title, "vi"));
  const pages = Math.max(1, Math.ceil(list.length / 20));
  const current = Math.min(page, pages);
  const visible = list.slice((current - 1) * 20, current * 20);
  const selectable =
    section !== "thung-rac" && !!module && !module.singleton;
  const rowControls = sortable && module.kind !== "seo";
  // Chỉ tính mục đang nhìn thấy, không bao giờ thao tác trên mục khuất.
  const picked = selectable
    ? visible.filter((r) => selected.includes(r.id))
    : [];
  const goToPage = (next: number) => {
    setPage(next);
    setSelected([]);
  };
  const recent = active
    .filter((r) => ["product", "article"].includes(r.kind))
    .slice(0, 10);
  const needsFix = active.filter((r) => recordWarnings(r).length);
  const emptyCats = active.filter(
    (r) =>
      r.kind === "product_category" &&
      !active.some(
        (p) =>
          p.data.category_id === r.id || p.data.secondary_category_id === r.id,
      ),
  );
  const contentKinds = [
    "product",
    "product_category",
    "article",
    "tag",
    "page",
    "slider",
    "system_image",
  ];
  const navLink = (path: string, label: string) => {
    const Icon = navIcons[path];
    return (
      <Link
        key={path}
        className={section === path ? "active" : ""}
        aria-current={section === path ? "page" : undefined}
        href={`/admin/${path}`}
      >
        {Icon && <Icon aria-hidden size={22} />}
        {label}
      </Link>
    );
  };
  const moduleLink = (m: (typeof modules)[number]) => navLink(m.route, m.label);
  const extraLink = ([path, label]: string[]) => navLink(path, label);
  const count = (kind: string) => active.filter((r) => r.kind === kind).length;
  const tally = (kind: string, test: (r: CmsRecord) => boolean) =>
    active.filter((r) => r.kind === kind && test(r)).length;
  const isDraft = (r: CmsRecord) => r.status === "draft";
  const attention = [
    ...(newLeads === null
      ? []
      : [
          {
            label: "Khách chưa liên hệ",
            href: "/admin/khach-de-lai",
            value: newLeads,
            badge: "Cần gọi lại",
          },
        ]),
    {
      label: "Sản phẩm chưa có mô tả, khách chưa thấy",
      href: "/admin/san-pham?need=description",
      value: tally("product", needs.description[1]),
    },
    {
      label: "Sản phẩm bản nháp",
      href: "/admin/san-pham?status=draft",
      value: tally("product", isDraft),
    },
    {
      label: "Bài viết bản nháp",
      href: "/admin/bai-viet?status=draft",
      value: tally("article", isDraft),
    },
    {
      label: "Sản phẩm chưa có ảnh",
      href: "/admin/san-pham?need=image",
      value: tally("product", needs.image[1]),
    },
    {
      label: "Bài viết chưa có ảnh",
      href: "/admin/bai-viet?need=image",
      value: tally("article", needs.image[1]),
    },
    {
      label: "Sản phẩm thiếu tiêu đề hoặc mô tả SEO",
      href: "/admin/san-pham?need=seo",
      value: tally("product", needs.seo[1]),
    },
    {
      label: "Bài viết thiếu tiêu đề hoặc mô tả SEO",
      href: "/admin/bai-viet?need=seo",
      value: tally("article", needs.seo[1]),
    },
  ] as { label: string; href: string; value: number; badge?: string }[];
  return (
    <div className="cms-root">
      <header className="cms-header">
        <Link href="/admin">TÔN PHÚC · Quản trị</Link>
        <button
          className="cms-menu"
          aria-expanded={menu}
          aria-controls="cms-sidebar"
          onClick={() => setMenu(!menu)}
        >
          Menu quản trị
        </button>
        <span>{user.email}</span>
        <button
          onClick={() =>
            action(async () => {
              await cmsBrowser().auth.signOut();
              setUser(null);
              router.replace("/admin");
            })
          }
        >
          Đăng xuất
        </button>
      </header>
      <div className="cms-layout">
        <nav
          id="cms-sidebar"
          ref={navRef}
          className={`cms-sidebar ${menu ? "is-open" : ""}`}
          aria-label="Quản trị"
        >
          <div className="cms-nav-scroll">
            <p className="cms-nav-group">Xem nhanh</p>
            <Link
              className={section === "tong-quan" ? "active" : ""}
              aria-current={section === "tong-quan" ? "page" : undefined}
              href="/admin"
            >
              <LayoutDashboard aria-hidden size={22} />
              Tổng quan
            </Link>
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden size={22} />
              Xem trang web
            </a>
            <p className="cms-nav-group">Nội dung</p>
            {modules
              .filter((m) => contentKinds.includes(m.kind))
              .map(moduleLink)}
            {extras
              .filter(([path]) =>
                ["thu-vien", "thung-rac", "khach-de-lai", "thong-ke", "du-lieu"].includes(path),
              )
              .map(extraLink)}
          </div>
          <div className="cms-nav-settings">
            <button
              type="button"
              className="cms-nav-toggle"
              aria-expanded={settingsOpen}
              aria-controls="cms-nav-settings-list"
              onClick={() => setSettingsOpen(!settingsOpen)}
            >
              Cài đặt
              {settingsOpen ? (
                <ChevronUp aria-hidden size={24} />
              ) : (
                <ChevronDown aria-hidden size={24} />
              )}
            </button>
            <div id="cms-nav-settings-list" hidden={!settingsOpen}>
              {modules
                .filter((m) => settingKinds.includes(m.kind))
                .map(moduleLink)}
              {extras
                .filter(([path]) => settingExtras.includes(path))
                .map(extraLink)}
            </div>
          </div>
        </nav>
        <div className="cms-workspace">
          <div className={`cms-toast ${message ? "has-message" : ""}`}>
            <p role="status">{message}</p>
            {message && (
              <button type="button" onClick={() => setMessage("")}>
                Đóng
              </button>
            )}
          </div>
          {section === "tong-quan" ? (
            <>
              <h1>Tổng quan</h1>
              <h2>Bạn muốn làm gì?</h2>
              <div className="cms-quick">
                <Link className="is-main" href="/admin/san-pham?new=1">
                  <Package aria-hidden size={32} />
                  <strong>Thêm sản phẩm</strong>
                  <span>Đăng một mặt hàng mới</span>
                </Link>
                <Link href="/admin/bai-viet?new=1">
                  <Newspaper aria-hidden size={32} />
                  <strong>Thêm bài viết</strong>
                  <span>Viết tin tức mới</span>
                </Link>
                <Link href="/admin/banner?new=1">
                  <Images aria-hidden size={32} />
                  <strong>Thêm banner</strong>
                  <span>Ảnh lớn ở trang chủ</span>
                </Link>
              </div>
              <h2>Nội dung đang có</h2>
              <div className="cms-stats">
                {[
                  ["product", "Sản phẩm"],
                  ["article", "Bài viết"],
                  ["product_category", "Danh mục sản phẩm"],
                ].map(([kind, label]) => (
                  <Link
                    key={kind}
                    href={`/admin/${modules.find((m) => m.kind === kind)?.route}`}
                  >
                    <strong>{count(kind)}</strong>
                    {label}
                  </Link>
                ))}
              </div>
              <div className="cms-stats cms-attention">
                {attention.map((a) => (
                  <Link
                    key={a.label}
                    className={a.value ? "needs-work" : ""}
                    href={a.href}
                  >
                    <strong>{a.value}</strong>
                    {a.label}
                    {a.value > 0 && (
                      <span className="cms-badge">{a.badge || "Cần bổ sung"}</span>
                    )}
                  </Link>
                ))}
              </div>
              <div className="cms-columns">
                <section>
                <h2>Mới sửa gần nhất</h2>
                {recent.length ? (
                  recent.map((r) => (
                    <p key={r.id}>
                      <Link
                        href={`/admin/${modules.find((m) => m.kind === r.kind)?.route}?edit=${r.id}`}
                      >
                        {r.title}
                      </Link>{" "}
                      · {r.kind === "product" ? "Sản phẩm" : "Bài viết"} ·{" "}
                      {new Date(r.updated_at).toLocaleString("vi-VN")}
                    </p>
                  ))
                ) : (
                  <p className="cms-empty">
                    Chưa có nội dung nào. Bấm “Thêm sản phẩm” hoặc “Thêm bài
                    viết” ở trên để bắt đầu.
                  </p>
                )}
                </section>
                <section>
                <h2>Cần xử lý</h2>
                {needsFix.length || emptyCats.length ? (
                  <>
                    {needsFix.map((r) => (
                      <p key={r.id}>
                        <Link
                          href={`/admin/${modules.find((m) => m.kind === r.kind)?.route}?edit=${r.id}`}
                        >
                          {r.title}: {recordWarnings(r).join(", ")}
                        </Link>
                      </p>
                    ))}
                    {emptyCats.map((r) => (
                      <p key={r.id}>
                        <Link
                          href={`/admin/${modules.find((m) => m.kind === r.kind)?.route}?edit=${r.id}`}
                        >
                          Danh mục trống: {r.title}
                        </Link>
                      </p>
                    ))}
                  </>
                ) : (
                  <p className="cms-empty">
                    Chưa có nội dung nào cần xử lý.
                  </p>
                )}
                </section>
              </div>
            </>
          ) : section === "thu-vien" ? (
            <MediaLibrary />
          ) : section === "khach-de-lai" ? (
            <ChatLeads onMessage={setMessage} />
          ) : section === "thong-ke" ? (
            <SiteStatsReport />
          ) : section === "du-lieu" ? (
            <DataTools records={records} onDone={load} />
          ) : section === "tai-khoan" ? (
            <Account
              reset={allowRecovery && params.get("reset") === "1"}
              onLogout={() => setUser(null)}
            />
          ) : section === "nhat-ky" ? (
            <>
              <h1>Nhật ký thay đổi</h1>
              <button
                onClick={() =>
                  action(async () => {
                    const { data, error } = await cmsBrowser()
                      .from("cms_audit")
                      .select("*")
                      .order("created_at", { ascending: false })
                      .limit(200);
                    if (error) throw error;
                    setAudit(data || []);
                    // Chưa chạy cập nhật database thì vẫn xem được nhật ký, chỉ thiếu email.
                    const names = await cmsBrowser().rpc("cms_actor_emails");
                    if (!names.error) setActors(names.data || {});
                  })
                }
              >
                Tải 200 sự kiện gần nhất
              </button>
              <div className="cms-list">
                {audit.map((a) => (
                  <article key={a.id}>
                    <strong>{a.title || "Dữ liệu hệ thống"}</strong>
                    <p>
                      {a.action} ·{" "}
                      {new Date(a.created_at).toLocaleString("vi-VN")}
                    </p>
                    <small>
                      Tài khoản:{" "}
                      {!a.actor
                        ? "Tác vụ hệ thống"
                        : actors[a.actor] ||
                          (a.actor === user.id ? user.email : a.actor)}
                    </small>
                  </article>
                ))}
              </div>
            </>
          ) : editing && module ? (
            <RecordEditor
              key={editing.id || "new"}
              module={module}
              record={editing}
              records={records}
              onDone={(note) => {
                setEditing(null);
                router.replace(`/admin/${section}`);
                if (note) setMessage(note);
                load().catch((e) => setMessage(e.message));
              }}
            />
          ) : module || section === "thung-rac" ? (
            <>
              <div className="cms-toolbar">
                <h1>{module?.label || "Thùng rác (30 ngày)"}</h1>
                {module && (
                  <button
                    className="cms-primary"
                    disabled={bulkRunning}
                    onClick={() =>
                      setEditing(
                        module.singleton
                          ? active.find((r) => r.kind === module.kind) || {}
                          : {},
                      )
                    }
                  >
                    {module.singleton ? "Sửa cấu hình" : "Thêm mới"}
                  </button>
                )}
                {module?.kind === "slider" && (
                  <Link href="/admin/cai-dat-slider">Cài đặt tự chuyển</Link>
                )}
                {module?.kind === "product" && (
                  <Link href="/admin/du-lieu">Tải dữ liệu về</Link>
                )}
              </div>
              {moveFrom && (
                <section className="cms-note">
                  <h2>Chuyển nội dung từ {moveFrom.title}</h2>
                  <label>
                    Danh mục đích
                    <select
                      value={moveTo}
                      onChange={(e) => setMoveTo(e.target.value)}
                    >
                      <option value="">Chọn danh mục</option>
                      {active
                        .filter(
                          (c) =>
                            c.kind === moveFrom.kind && c.id !== moveFrom.id,
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="cms-actions">
                    <button
                      disabled={busy || bulkRunning || !moveTo}
                      onClick={() =>
                        action(async () => {
                          const { data, error } = await cmsBrowser().rpc(
                            "cms_move_category",
                            { source_id: moveFrom.id, destination_id: moveTo },
                          );
                          if (error) throw error;
                          setMoveFrom(null);
                          await load();
                          setMessage(`Đã chuyển ${data} nội dung.`);
                        })
                      }
                    >
                      Xác nhận chuyển toàn bộ
                    </button>
                    <button onClick={() => setMoveFrom(null)}>Hủy</button>
                  </div>
                </section>
              )}
              <fieldset className="cms-filters" disabled={bulkRunning}>
                <legend className="cms-sr-only">Lọc danh sách</legend>
                <label>
                  Tìm không dấu
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      goToPage(1);
                    }}
                  />
                </label>
                <label>
                  Trạng thái
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      goToPage(1);
                    }}
                  >
                    <option value="">Tất cả</option>
                    <option value="draft">Nháp</option>
                    <option value="published">Hiển thị</option>
                    <option value="hidden">Ẩn</option>
                  </select>
                </label>
                {["product", "article"].includes(module?.kind) && (
                  <label>
                    Cần bổ sung
                    <select
                      value={need}
                      onChange={(e) => {
                        setNeed(e.target.value);
                        goToPage(1);
                      }}
                    >
                      <option value="">Tất cả</option>
                      {Object.entries(needs)
                        .filter(
                          ([key]) =>
                            key !== "description" || module.kind === "product",
                        )
                        .map(([key, [label]]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {module?.kind === "product" && (
                  <label>
                    Danh mục
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setSecondary("");
                        goToPage(1);
                      }}
                    >
                      <option value="">Tất cả</option>
                      {active
                        .filter(
                          (r) =>
                            r.kind === "product_category" && !r.data.parent_id,
                        )
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {module?.kind === "product" && (
                  <label>
                    Danh mục cấp 2
                    <select
                      value={secondary}
                      onChange={(e) => {
                        setSecondary(e.target.value);
                        goToPage(1);
                      }}
                    >
                      <option value="">Tất cả</option>
                      {active
                        .filter(
                          (r) =>
                            r.kind === "product_category" &&
                            r.data.parent_id &&
                            (!category || r.data.parent_id === category),
                        )
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => {
                      setFeatured(e.target.checked);
                      goToPage(1);
                    }}
                  />{" "}
                  Nổi bật
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={alpha}
                    onChange={(e) => {
                      setAlpha(e.target.checked);
                      setSelected([]);
                    }}
                  />{" "}
                  Tên A–Z
                </label>
              </fieldset>
              {selectable && (
                <BulkBar
                  selected={picked.length}
                  total={visible.length}
                  running={bulkRunning}
                  disabled={busy || bulkRunning || savingIds.length > 0}
                  canTrash={!noTrashKinds.includes(module.kind)}
                  onSelectAll={(checked) =>
                    setSelected(checked ? visible.map((r) => r.id) : [])
                  }
                  onHide={() => bulk(picked, "hide")}
                  onShow={() => bulk(picked, "show")}
                  onTrash={() => bulk(picked, "trash")}
                />
              )}
              <div className="cms-list">
                {visible.map((r) => {
                  const saving = savingIds.includes(r.id);
                  const locked = busy || bulkRunning || saving;
                  return (
                    <article
                      key={r.id}
                      className={r.data.parent_id ? "cms-child" : ""}
                    >
                      {selectable && (
                        <RowPick
                          title={r.title}
                          checked={selected.includes(r.id)}
                          disabled={bulkRunning}
                          onChange={(checked) =>
                            setSelected((old) =>
                              checked
                                ? [...old, r.id]
                                : old.filter((id) => id !== r.id),
                            )
                          }
                        />
                      )}
                      {r.data.image && (
                        <img src={r.data.image} alt="" width={80} height={70} />
                      )}
                      <div>
                        <strong>{r.title}</strong>
                        <p>
                          {r.status === "published"
                            ? "Hiển thị"
                            : r.status === "draft"
                              ? "Nháp"
                              : "Ẩn"}{" "}
                          {r.data.featured ? "· Nổi bật" : ""} ·{" "}
                          {new Date(r.updated_at).toLocaleString("vi-VN")}
                        </p>
                        <small>{r.slug}</small>
                        <p>
                          {[
                            r.data.category_id,
                            r.data.secondary_category_id,
                            r.data.parent_id,
                          ]
                            .filter(Boolean)
                            .map((id) => active.find((c) => c.id === id)?.title)
                            .join(" / ")}
                        </p>
                        {["product_category", "article_category", "tag"].includes(
                          r.kind,
                        ) && (
                          <p>
                            {
                              active.filter(
                                (p) =>
                                  p.data.category_id === r.id ||
                                  p.data.secondary_category_id === r.id ||
                                  (p.data.tag_ids || []).includes(r.id),
                              ).length
                            }{" "}
                            nội dung đang dùng
                          </p>
                        )}
                        {recordWarnings(r).map((w) => (
                          <span className="cms-badge" key={w}>
                            {w}
                          </span>
                        ))}
                      </div>
                      <div className="cms-actions">
                        {r.deleted_at ? (
                          <>
                            <span>
                              Đã xóa:{" "}
                              {new Date(r.deleted_at).toLocaleDateString("vi-VN")}
                              {Date.now() - new Date(r.deleted_at).getTime() >
                              30 * 86400000
                                ? " · Quá 30 ngày, đang chờ xóa thủ công"
                                : ""}
                            </span>
                            <button
                              disabled={locked}
                              onClick={() => trash(r, "restore")}
                            >
                              Khôi phục
                            </button>
                            <button
                              className="cms-danger"
                              disabled={locked}
                              onClick={() => trash(r, "purge")}
                            >
                              Xóa vĩnh viễn
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              disabled={locked}
                              onClick={() => {
                                setEditing(r);
                                router.replace(`/admin/${section}`);
                              }}
                            >
                              Sửa
                            </button>
                            <button
                              disabled={locked}
                              onClick={() =>
                                saveRecord(
                                  r,
                                  r.status === "published"
                                    ? { status: "hidden" }
                                    : {
                                        status: "published",
                                        data: withPublishDate(
                                          r.data,
                                          r,
                                          "published",
                                        ),
                                      },
                                )
                              }
                            >
                              {r.status === "published" ? "Ẩn" : "Hiện"}
                            </button>
                            {!noTrashKinds.includes(r.kind) && (
                              <button
                                className="cms-danger"
                                disabled={locked}
                                onClick={() => trash(r, "trash")}
                              >
                                Thùng rác
                              </button>
                            )}
                            {["product_category", "article_category"].includes(
                              r.kind,
                            ) && (
                              <button
                                disabled={locked}
                                onClick={() => {
                                  setMoveFrom(r);
                                  setMoveTo("");
                                }}
                              >
                                Chuyển nội dung
                              </button>
                            )}
                          </>
                        )}
                      </div>
                      {rowControls && (
                        <RowControls
                          record={r}
                          saving={saving}
                          disabled={locked}
                          onFeatured={() =>
                            saveRecord(r, {
                              data: { ...r.data, featured: !r.data.featured },
                            })
                          }
                          onOrder={(value) =>
                            saveRecord(r, {
                              data: { ...r.data, sort_order: value },
                            })
                          }
                          onInvalid={setMessage}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
              {!list.length && (
                <p>
                  Chưa có dữ liệu phù hợp. Các mục tĩnh/ảnh hệ thống có thể thêm
                  bằng đúng vị trí trong form.
                </p>
              )}
              <div className="cms-pagination">
                <button
                  disabled={bulkRunning || current === 1}
                  onClick={() => goToPage(current - 1)}
                >
                  Trang trước
                </button>
                <span>
                  Trang {current} / {pages}, tổng {list.length} mục
                </span>
                <button
                  disabled={bulkRunning || current === pages}
                  onClick={() => goToPage(current + 1)}
                >
                  Trang sau
                </button>
              </div>
            </>
          ) : (
            <h1>Không tìm thấy mục quản trị</h1>
          )}
        </div>
      </div>
    </div>
  );
}
function Account({
  reset,
  onLogout,
}: {
  reset: boolean;
  onLogout: () => void;
}) {
  const [current, setCurrent] = useState(""),
    [next, setNext] = useState(""),
    [again, setAgain] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section>
      <h1>{reset ? "Đặt lại mật khẩu" : "Tài khoản"}</h1>
      <p>Bạn tự nhập mật khẩu ở đây. Đổi xong phải đăng nhập lại.</p>
      <form
        className="cms-account"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            if (next.length < 8 || next !== again)
              throw new Error(
                "Mật khẩu mới cần ít nhất 8 ký tự và hai lần nhập phải khớp.",
              );
            const sb = cmsBrowser();
            const { data } = await sb.auth.getUser();
            if (!reset) {
              const { error } = await sb.auth.signInWithPassword({
                email: data.user.email,
                password: current,
              });
              if (error) throw new Error("Mật khẩu hiện tại chưa đúng");
            }
            const { error } = await sb.auth.updateUser({ password: next });
            if (error) throw error;
            await fetch('/admin/auth/recovery-complete',{method:'POST'});
            await sb.auth.signOut();
            onLogout();
          } catch (e) {
            setMessage(e.message);
          } finally {
            setCurrent("");
            setNext("");
            setAgain("");
            setBusy(false);
          }
        }}
      >
        {!reset && (
          <label>
            Mật khẩu hiện tại
            <input
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          </label>
        )}
        <label>
          Mật khẩu mới
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
          />
        </label>
        <label>
          Nhập lại mật khẩu mới
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            required
          />
        </label>
        <button disabled={busy} className="cms-primary">
          Lưu mật khẩu và đăng xuất
        </button>
        <p role="status">{message}</p>
      </form>
    </section>
  );
}
