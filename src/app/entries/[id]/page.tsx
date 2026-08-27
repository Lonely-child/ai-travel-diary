import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EntryStudio } from "@/components/entries/entry-studio";

export default async function EntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: entry, error } = await supabase
    .from("entries")
    .select("id, trip_id, title, content, entry_date, created_at, status, share_token")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (error.message.includes("share_token")) {
      return (
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            数据库还没升级分享功能。请在 Supabase SQL Editor 中执行仓库里的
            supabase/migrate-stage3.sql，然后刷新本页。
          </p>
        </main>
      );
    }
    notFound();
  }
  if (!entry) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <Link
        href="/entries"
        className="no-print mb-4 inline-block text-sm text-zinc-500 transition-colors hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        ← 我的游记
      </Link>
      <EntryStudio
        entryId={entry.id}
        tripId={entry.trip_id}
        initialTitle={entry.title ?? "未命名游记"}
        initialContent={entry.content ?? ""}
        initialStatus={entry.status ?? "draft"}
        initialShareToken={entry.share_token}
        dateLabel={formatDate(entry.entry_date ?? entry.created_at)}
      />
    </main>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
