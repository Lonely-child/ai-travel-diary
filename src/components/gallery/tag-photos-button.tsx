"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { tagPhotosAction } from "@/app/gallery/actions";

export function TagPhotosButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const router = useRouter();

  async function handle() {
    setLoading(true);
    setError(null);
    setDone(null);
    const res = await tagPhotosAction();
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setDone(res.taggedCount ?? 0);
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={handle}
        disabled={loading}
        className="flex h-11 items-center justify-center gap-2 rounded-full border border-line-strong bg-paper-soft px-5 font-medium text-ink transition-colors hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "打标签中…" : "🏷 给照片打标签"}
      </button>
      {done !== null && (
        <p className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">
          已为 {done} 张照片打上标签
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
