// Logic thuần của chatbox khách: kiểm đầu vào, chọn dữ liệu thật liên quan, kiểm đầu ra chống bịa.
// Không import server-only để test bằng Node; phần gọi Gemini nằm ở lib/ai/chat.ts.
import { gasTypeOf } from "./gas";

export const CHAT_LIMITS = {
  question: 300, // ký tự mỗi câu hỏi
  history: 6, // số tin gần nhất gửi kèm
  historyChars: 600, // ký tự mỗi tin trong lịch sử
  userTurns: 10, // số câu hỏi mỗi phiên
  perMinute: 6, // yêu cầu mỗi phút mỗi người
  perHour: 40, // yêu cầu mỗi giờ mỗi người
  leadPerHour: 5,
  answer: 900,
};

export type ChatMessage = { role: "user" | "assistant"; text: string };
export type Candidate = {
  kind: "product" | "article";
  slug: string;
  title: string;
  url: string;
  facts: string; // chữ lấy từ dữ liệu thật để model dựa vào
  price: boolean; // có giá số thật
};
export type ChatLink = { title: string; url: string; kind: "product" | "article" };

export const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const STOP = new Set(
  "la co khong cho cua va the nao nay do bao nhieu gia ban mua toi muon can hoi voi tai cac mot nhung duoc bi sao gi o dang xin chao shop ben minh em anh chi ah a ha oi nhe nha gas ga lanh binh kg".split(
    " ",
  ),
);

/** Kiểm tra và làm sạch phần gửi lên. Trả lỗi tiếng Việt thân thiện khi sai. */
export function parseChatInput(
  body: any,
): { ok: true; messages: ChatMessage[] } | { ok: false; error: string } {
  const list = body?.messages;
  if (!Array.isArray(list) || !list.length)
    return { ok: false, error: "Bạn hãy nhập câu hỏi nhé." };
  const messages: ChatMessage[] = [];
  for (const item of list.slice(-(CHAT_LIMITS.history + 1))) {
    const role = item?.role;
    const text = typeof item?.text === "string" ? item.text.trim() : "";
    if ((role !== "user" && role !== "assistant") || !text)
      return { ok: false, error: "Yêu cầu không hợp lệ." };
    messages.push({
      role,
      text: text.slice(0, role === "user" ? CHAT_LIMITS.question : CHAT_LIMITS.historyChars),
    });
  }
  const last = messages[messages.length - 1];
  if (last.role !== "user") return { ok: false, error: "Yêu cầu không hợp lệ." };
  const rawLast = list[list.length - 1]?.text;
  if (typeof rawLast === "string" && rawLast.trim().length > CHAT_LIMITS.question)
    return { ok: false, error: `Câu hỏi tối đa ${CHAT_LIMITS.question} ký tự, bạn hãy rút gọn giúp nhé.` };
  // Trình duyệt chỉ gửi vài tin gần nhất, kèm `turns` là số câu khách đã hỏi trong phiên.
  const turns = Math.max(Number(body?.turns) || 0, list.filter((m: any) => m?.role === "user").length);
  if (turns > CHAT_LIMITS.userTurns)
    return { ok: false, error: "Phiên chat này đã đạt giới hạn câu hỏi. Bạn gọi hotline hoặc để lại số điện thoại để được tư vấn tiếp nhé." };
  return { ok: true, messages };
}

/** Phần trình duyệt gửi lên: vài tin gần nhất đã cắt ngắn, để chat dài không vượt giới hạn dung lượng. */
export function chatPayload(messages: ChatMessage[]) {
  return {
    turns: messages.filter((m) => m.role === "user").length,
    messages: messages.slice(-(CHAT_LIMITS.history + 1)).map(({ role, text }) => ({
      role,
      text: text.slice(0, role === "user" ? CHAT_LIMITS.question : CHAT_LIMITS.historyChars),
    })),
  };
}

/** Số điện thoại Việt Nam: 10–11 số, bắt đầu bằng 0 (nhận cả +84). Trả null nếu sai. */
export function normalizePhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let digits = value.replace(/[^0-9]/g, "");
  if (/^84[0-9]{9,10}$/.test(digits)) digits = "0" + digits.slice(2);
  return /^0[0-9]{9,10}$/.test(digits) ? digits : null;
}

/** `product`: tên và quy cách do máy chủ tra từ sản phẩm có thật; khi đó khách chỉ cần nhập số điện thoại. */
export function parseLeadInput(body: any, product = "") {
  const name = (typeof body?.name === "string" ? body.name.trim() : "") || (product ? "Khách chưa để tên" : "");
  const message = (typeof body?.message === "string" ? body.message.trim() : "") || (product ? `Nhờ gọi lại báo giá: ${product}`.slice(0, 1000) : "");
  const phone = normalizePhone(body?.phone);
  const path =
    typeof body?.path === "string" && body.path.startsWith("/") && body.path.length <= 200
      ? body.path
      : null;
  if (!name || name.length > 80) return { ok: false as const, error: "Bạn nhập giúp tên (tối đa 80 ký tự) nhé." };
  if (!phone) return { ok: false as const, error: "Số điện thoại chưa đúng. Bạn nhập số Việt Nam 10–11 số, ví dụ 0903123456." };
  if (!message || message.length > 1000) return { ok: false as const, error: "Bạn nhập giúp nội dung cần tư vấn (tối đa 1.000 ký tự) nhé." };
  return {
    ok: true as const,
    name,
    phone,
    message,
    path,
    website: typeof body?.website === "string" ? body.website : "",
  };
}

type Source = { slug: string; title: string; url: string; text: string; price?: boolean; boost?: string };

/** Chọn tối đa vài sản phẩm và bài liên quan nhất tới câu hỏi (và câu hỏi trước đó). */
export function rankCandidates(
  messages: ChatMessage[],
  products: Source[],
  articles: Source[],
  max = { products: 5, articles: 3 },
): Candidate[] {
  const users = messages.filter((m) => m.role === "user");
  const pick = (question: string) => {
    const words = fold(question).split(" ").filter((w) => w.length >= 2 && !STOP.has(w));
    const gas = gasTypeOf(question);
    const score = (source: Source) => {
      const title = fold(source.title);
      const body = fold(source.text);
      let value = 0;
      for (const word of words) {
        if (title.includes(word)) value += 3;
        else if (body.includes(word)) value += 1;
      }
      if (gas && gasTypeOf(source.title) === gas) value += 6;
      return value;
    };
    const top = (list: Source[], kind: Candidate["kind"], count: number) =>
      list
        .map((source) => ({ source, value: score(source) }))
        .filter((x) => x.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, count)
        .map(({ source }) => ({
          kind,
          slug: source.slug,
          title: source.title,
          url: source.url,
          facts: source.text,
          price: !!source.price,
        }));
    return [...top(products, "product", max.products), ...top(articles, "article", max.articles)];
  };
  // Ưu tiên câu hỏi mới nhất; chỉ khi câu đó không khớp gì (ví dụ "bình bao nhiêu kg?") mới dùng thêm câu trước.
  const latest = pick(users[users.length - 1]?.text || "");
  if (latest.length || users.length < 2) return latest;
  return pick(users.slice(-2).map((m) => m.text).join(" "));
}

// Số tiền: số đứng riêng (không dính chữ như R32, 410A) theo sau là đơn vị tiền.
const PRICE = new RegExp("(?<![\\p{L}\\d.,])\\d[\\d.,]*\\s*(?:đ|₫|vnđ|vnd|đồng|nghìn|ngàn|triệu|k|tr)(?![\\p{L}\\d])", "iu");
// Câu nói rõ là chưa có thông tin thì được nhắc tới chính sách để mời khách liên hệ.
const DISCLAIMER = /chưa có thông tin|không có thông tin|chưa có dữ liệu|chưa rõ|không rõ|chưa được cung cấp/i;
const CLAIMS = [
  "bảo hành",
  "giao hàng",
  "vận chuyển",
  "miễn phí",
  "đổi trả",
  "hoàn tiền",
  "trả góp",
  "chiết khấu",
  "khuyến mãi",
  "giảm giá",
];

const missingDiacritics = (text: string) => {
  const words = (text.normalize("NFC").match(new RegExp("[\\p{L}]{3,}", "gu")) || []) as string[];
  if (words.length < 8) return false;
  const marked = words.filter((w) => /[\u0300-\u036f]|đ/i.test(w.normalize("NFD")));
  return marked.length / words.length < 0.2;
};

export type ChatReply = { answer: string; links: ChatLink[]; offerContact: boolean };

/** Làm sạch chữ model trả: bỏ Markdown, liên kết tự viết. */
export function cleanAnswer(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/^[ \t]*#+[ \t]*/gm, "")
    .trim();
}

/** true nếu câu trả lời (đã làm sạch) vi phạm quy tắc chống bịa. */
export function answerBlocked(answer: string, candidates: Candidate[]): boolean {
  if (!answer || answer.length > CHAT_LIMITS.answer) return true;
  if (missingDiacritics(answer)) return true;
  const facts = fold(candidates.map((c) => c.facts + " " + c.title).join(" "));
  if (PRICE.test(answer) && !candidates.some((c) => c.price)) return true;
  // Chỉ nhắc tên chủ đề ("về chính sách chiết khấu, mời liên hệ") thì không phải cam kết.
  const lower = answer.toLowerCase().replace(new RegExp("(?:chính sách|về|vấn đề|việc)\\s+(?:" + CLAIMS.join("|") + ")", "g"), "");
  for (const claim of CLAIMS)
    if (lower.includes(claim) && !facts.includes(fold(claim)) && !DISCLAIMER.test(answer)) return true;
  return false;
}

/**
 * Không tin đầu ra của model. Giữ câu trả lời chỉ khi:
 * không có liên kết do model tự viết, không nêu giá khi dữ liệu không có giá số,
 * không nêu chính sách bảo hành/giao hàng… khi dữ liệu không nhắc, và viết tiếng Việt có dấu.
 * Liên kết luôn được dựng từ slug nằm trong danh sách ứng viên.
 */
export function parseChatOutput(output: string, candidates: Candidate[]): ChatReply | null {
  let raw: any;
  try {
    raw = JSON.parse(output);
  } catch {
    return null;
  }
  if (typeof raw?.answer !== "string") return null;
  const answer = cleanAnswer(raw.answer);
  if (answerBlocked(answer, candidates)) return null;
  const pick = (slugs: unknown, kind: Candidate["kind"]) =>
    (Array.isArray(slugs) ? slugs : [])
      .map((slug) => candidates.find((c) => c.kind === kind && c.slug === slug))
      .filter(Boolean) as Candidate[];
  const links = [...pick(raw.products, "product"), ...pick(raw.articles, "article")]
    .slice(0, 3)
    .map((c) => ({ title: c.title, url: c.url, kind: c.kind }));
  return { answer, links, offerContact: raw.offer_contact === true };
}

/**
 * Lấy dần giá trị chuỗi "answer" từ JSON đang đến từng mảnh.
 * Trả chữ đã giải mã đến chỗ hiện có (bỏ nửa dấu thoát dở dang) và cờ complete khi chuỗi đã đóng.
 */
export function extractAnswer(json: string): { text: string; complete: boolean } {
  const start = /"answer"\s*:\s*"/.exec(json);
  if (!start) return { text: "", complete: false };
  const map: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", '"': '"', "\\": "\\", "/": "/" };
  let out = "";
  for (let i = start.index + start[0].length; i < json.length; i++) {
    const ch = json[i];
    if (ch === '"') return { text: out, complete: true };
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = json[i + 1];
    if (next === undefined) break;
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) break;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 5;
    } else {
      out += map[next] ?? next;
      i += 1;
    }
  }
  return { text: out, complete: false };
}

/**
 * Phát câu trả lời theo luồng nhưng vẫn giữ bộ lọc chống bịa: chỉ nhả ra những CÂU đã trọn vẹn
 * và đã qua `answerBlocked` (cộng dồn từ đầu). Câu chưa qua được giữ lại, không bao giờ hiện cho khách.
 * Kết quả cuối vẫn do `parseChatOutput` quyết định; nếu khác phần đã nhả, phía khách thay bằng bản cuối.
 */
export class AnswerStream {
  private json = "";
  private sent = "";
  private diverged = false;
  constructor(private candidates: Candidate[]) {}

  push(chunk: string): string {
    this.json += chunk;
    if (this.diverged) return "";
    const { text, complete } = extractAnswer(this.json);
    let cut = complete ? text.length : 0;
    if (!complete) {
      const boundary = /[.!?…](?=\s)|\n/g;
      for (let m = boundary.exec(text); m; m = boundary.exec(text)) cut = m.index + m[0].length;
    }
    if (!cut) return "";
    const cleaned = cleanAnswer(text.slice(0, cut));
    if (cleaned.length <= this.sent.length) return "";
    if (!cleaned.startsWith(this.sent)) {
      this.diverged = true;
      return "";
    }
    if (answerBlocked(cleaned, this.candidates)) return "";
    const delta = cleaned.slice(this.sent.length);
    this.sent = cleaned;
    return delta;
  }
}
