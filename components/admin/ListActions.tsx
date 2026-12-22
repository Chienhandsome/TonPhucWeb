"use client";
import { useEffect, useRef, useState } from "react";
import {OkIcon as Eye, CancelIcon as EyeOff, RatingIcon as Star, FullTrashIcon as Trash2} from '@/components/FlatIcons';
import type { CmsRecord } from "@/lib/cms/config";
import { parseSortOrder } from "@/lib/cms/list";

export function RowControls({
  record,
  saving,
  disabled,
  onFeatured,
  onOrder,
  onInvalid,
}: {
  record: CmsRecord;
  saving: boolean;
  disabled: boolean;
  onFeatured: () => void;
  onOrder: (value: number | null) => Promise<boolean>;
  onInvalid: (message: string) => void;
}) {
  const saved = String(record.data.sort_order ?? "");
  const [draft, setDraft] = useState(saved);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  useEffect(() => {
    setDraft(saved);
  }, [record.id, record.version, saved]);
  async function commit() {
    if (draft === saved) return;
    const parsed = parseSortOrder(draft);
    if (!parsed) {
      setDraft(saved);
      onInvalid(
        `Thứ tự của “${record.title}” chỉ nhận số nguyên từ 0 trở lên hoặc để trống. Đã giữ giá trị cũ.`,
      );
      return;
    }
    if (parsed.value === (parseSortOrder(saved)?.value ?? null)) {
      setDraft(saved);
      return;
    }
    if (!(await onOrder(parsed.value))) setDraft(savedRef.current);
  }
  const featured = !!record.data.featured;
  return (
    <div className="cms-row-controls" aria-busy={saving}>
      <button
        type="button"
        className="cms-featured"
        aria-pressed={featured}
        disabled={disabled}
        onClick={onFeatured}
      >
        <Star aria-hidden size={22} />
        {featured ? "Đang nổi bật" : "Chưa nổi bật"}
      </button>
      <label className="cms-order">
        Thứ tự
        <input
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Thứ tự của ${record.title}`}
          value={draft}
          readOnly={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            // Enter chỉ rời ô, việc lưu đi qua onBlur nên không chạy hai lần.
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setDraft(saved);
          }}
        />
      </label>
      {/* Luôn giữ chỗ để dòng không nhảy khi đang bấm nút khác. */}
      <span className="cms-saving">{saving ? "Đang lưu…" : ""}</span>
    </div>
  );
}

export function RowPick({
  title,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="cms-pick">
      <input
        type="checkbox"
        aria-label={`Chọn ${title}`}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export function BulkBar({
  selected,
  total,
  running,
  disabled,
  canTrash,
  onSelectAll,
  onHide,
  onShow,
  onTrash,
}: {
  selected: number;
  total: number;
  running: boolean;
  disabled: boolean;
  canTrash: boolean;
  onSelectAll: (checked: boolean) => void;
  onHide: () => void;
  onShow: () => void;
  onTrash: () => void;
}) {
  const inactive = disabled || !selected;
  return (
    <div className="cms-bulk" role="group" aria-label="Thao tác nhiều mục">
      <label className="cms-pick-all">
        <input
          type="checkbox"
          checked={total > 0 && selected === total}
          disabled={disabled || !total}
          onChange={(e) => onSelectAll(e.target.checked)}
        />
        Chọn tất cả trang này
      </label>
      <span className="cms-bulk-count">
        {running ? "Đang xử lý…" : `Đã chọn ${selected} mục`}
      </span>
      <button type="button" disabled={inactive} onClick={onHide}>
        <EyeOff aria-hidden size={22} />
        Ẩn
      </button>
      <button type="button" disabled={inactive} onClick={onShow}>
        <Eye aria-hidden size={22} />
        Hiện
      </button>
      {canTrash && (
        <button
          type="button"
          className="cms-danger"
          disabled={inactive}
          onClick={onTrash}
        >
          <Trash2 aria-hidden size={22} />
          Đưa vào thùng rác
        </button>
      )}
    </div>
  );
}
