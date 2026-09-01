"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generateJournalAction } from "@/app/gallery/actions";

export function GenerateJournalButton({
  tripId,
  compact = false,
  label: labelProp,
}: {
  tripId?: string;
  compact?: boolean;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handle() {
    setLoading(true);
    setError(null);
    const res = await generateJournalAction(tripId);
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (tripId && res.entryId) {
      router.push(`/entries/${res.entryId}`);
    } else {
      router.push("/entries");
    }
    router.refresh();
  }

  const label = loading
    ? "正在生成…"
    : labelProp
      ? labelProp
      : tripId
        ? "生成游记"
        : "✨ 生成全部游记";

  const className = compact
    ? "flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent px-3.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
    : "flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div>
      <button
        type="button"
        onClick={handle}
        disabled={loading}
        className={className}
      >
        {label}
      </button>
      {error && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
