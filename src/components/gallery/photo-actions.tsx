"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface PhotoActionsProps {
  photoId: string;
  storagePath: string;
  takenAt: string | null;
}

/** 单张照片的操作：修改日期、删除。 */
export function PhotoActions({ photoId, storagePath, takenAt }: PhotoActionsProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(toInputValue(takenAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function saveDate() {
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) {
      setError("请选择日期");
      return;
    }
    // 用本地正午构造时间戳，避免时区换算导致日期偏移一天
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("photos")
      .update({ taken_at: dt.toISOString() })
      .eq("id", photoId);
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm("确定删除这张照片吗？此操作不可恢复。")) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();

    const { error: dbErr } = await supabase.from("photos").delete().eq("id", photoId);
    if (dbErr) {
      setBusy(false);
      setError(dbErr.message);
      return;
    }

    // 存储文件删除失败不算致命（最坏情况是留下一个孤儿文件），仅记录日志
    const { error: stErr } = await supabase.storage.from("photos").remove([storagePath]);
    if (stErr) console.error("[delete] 删除存储文件失败:", stErr);

    setBusy(false);
    router.refresh();
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1.5">
        <input
          type="date"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-7 min-w-0 flex-1 rounded bg-white/90 px-2 text-xs text-zinc-800 outline-none dark:bg-zinc-900/90 dark:text-zinc-100"
        />
        <button
          type="button"
          onClick={saveDate}
          disabled={busy}
          className="h-7 rounded bg-sky-500 px-2 text-xs font-medium text-white hover:bg-sky-400 disabled:opacity-60"
        >
          保存
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="h-7 rounded bg-white/20 px-2 text-xs text-white hover:bg-white/30"
        >
          取消
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          setValue(toInputValue(takenAt));
          setEditing(true);
        }}
        disabled={busy}
        className="h-7 rounded bg-white/20 px-2 text-xs text-white backdrop-blur hover:bg-white/30 disabled:opacity-60"
      >
        改日期
      </button>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="h-7 rounded bg-red-500/80 px-2 text-xs text-white backdrop-blur hover:bg-red-500 disabled:opacity-60"
      >
        删除
      </button>
      {error && (
        <span className="truncate text-xs text-red-200">{error}</span>
      )}
    </div>
  );
}

/** 把 ISO 时间转成 <input type="date"> 需要的 YYYY-MM-DD（按本地时区）。 */
function toInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
