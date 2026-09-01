"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  polishEntryAction,
  saveEntryAction,
  setPublishAction,
} from "@/app/entries/actions";
import { GenerateJournalButton } from "@/components/gallery/generate-journal-button";

const STYLES = ["更生动有画面", "更简洁短一些", "更像私人日记", "只改通顺、不改内容"];

export function EntryStudio({
  entryId,
  tripId,
  initialTitle,
  initialContent,
  initialStatus,
  initialShareToken,
  dateLabel,
}: {
  entryId: string;
  tripId: string | null;
  initialTitle: string;
  initialContent: string;
  initialStatus: string;
  initialShareToken: string | null;
  dateLabel: string;
}) {
  const router = useRouter();
  // 读取客户端 origin，避免在 effect 里同步 setState（触发 lint 告警 + 级联渲染）
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState(initialStatus);
  const [shareToken, setShareToken] = useState(initialShareToken);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const paragraphs = useMemo(
    () =>
      content
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [content],
  );

  const shareUrl =
    origin && shareToken && status === "published"
      ? `${origin}/s/${shareToken}`
      : "";

  async function save() {
    setBusy("save");
    setError(null);
    const res = await saveEntryAction(entryId, title, content);
    setBusy(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    setEditing(false);
    setMessage("已保存");
    router.refresh();
  }

  async function polish(style: string) {
    setBusy("polish");
    setError(null);
    setMessage(null);
    const res = await polishEntryAction(entryId, title, content, style);
    setBusy(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.title) setTitle(res.title);
    if (res.content) setContent(res.content);
    setMessage(`已按「${style}」润色并保存`);
    router.refresh();
  }

  async function togglePublish() {
    const next = status !== "published";
    setBusy("share");
    setError(null);
    const res = await setPublishAction(entryId, next);
    setBusy(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (next) {
      setStatus("published");
      setShareToken(res.shareToken ?? null);
      const url = `${window.location.origin}/s/${res.shareToken}`;
      try {
        await navigator.clipboard.writeText(url);
        setMessage("已发布，链接已复制");
      } catch {
        setMessage("已发布。复制下方链接即可分享");
      }
    } else {
      setStatus("draft");
      setMessage("已取消公开，链接失效");
    }
    router.refresh();
  }

  function exportMarkdown() {
    const md = `# ${title}\n\n${dateLabel}\n\n${content}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${title || "游记"}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className={btnSecondary}
        >
          {editing ? "取消编辑" : "编辑"}
        </button>
        {editing && (
          <button
            type="button"
            onClick={save}
            disabled={busy !== null}
            className={btnPrimary}
          >
            {busy === "save" ? "保存中…" : "保存"}
          </button>
        )}
        <div className="relative">
          <details className="group">
            <summary className={`${btnSecondary} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              {busy === "polish" ? "润色中…" : "AI 润色"}
            </summary>
            <div className="absolute z-10 mt-1 w-48 rounded-lg border border-line bg-paper-soft p-1 shadow-card">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => polish(s)}
                  className="block w-full rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-paper-deep"
                >
                  {s}
                </button>
              ))}
            </div>
          </details>
        </div>
        <button
          type="button"
          onClick={togglePublish}
          disabled={busy !== null}
          className={btnSecondary}
        >
          {busy === "share"
            ? "处理中…"
            : status === "published"
              ? "取消公开"
              : "发布分享"}
        </button>
        <button type="button" onClick={exportMarkdown} className={btnSecondary}>
          导出 Markdown
        </button>
        <button type="button" onClick={() => window.print()} className={btnSecondary}>
          打印 / 存 PDF
        </button>
        {tripId && (
          <GenerateJournalButton tripId={tripId} compact label="重新生成" />
        )}
      </div>

      {(error || message) && (
        <p
          className={`no-print mb-4 rounded-lg px-4 py-3 text-sm ${
            error
              ? "bg-red-500/10 text-red-600 dark:text-red-400"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {error ?? message}
        </p>
      )}

      {shareUrl && (
        <p className="no-print mb-4 break-all rounded-lg bg-paper-deep px-4 py-3 text-sm text-ink-soft">
          公开链接：{shareUrl}
        </p>
      )}

      {editing ? (
        <div className="flex flex-col gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-line-strong bg-paper-soft px-4 py-2.5 font-display text-xl font-semibold text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={18}
            className="w-full resize-y rounded-lg border border-line-strong bg-paper-soft px-4 py-3 text-base leading-7 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>
      ) : (
        <article className="print-article">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-ink-soft">{dateLabel}</p>
          <div className="mt-6 flex flex-col gap-5">
            {paragraphs.map((p, i) => (
              <p key={i} className="text-base leading-8 text-ink">
                {p}
              </p>
            ))}
          </div>
        </article>
      )}
    </div>
  );
}

const btnPrimary =
  "flex h-9 items-center rounded-full bg-accent px-3.5 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60";
const btnSecondary =
  "flex h-9 items-center rounded-full border border-line-strong bg-paper-soft px-3.5 text-sm font-medium text-ink hover:bg-paper-deep disabled:opacity-60";
