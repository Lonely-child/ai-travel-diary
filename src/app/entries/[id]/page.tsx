import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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

  const { data: entry } = await supabase
    .from("entries")
    .select("id, title, content, entry_date, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!entry) notFound();

  const content: string = entry.content ?? "";
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <Link
        href="/entries"
        className="mb-4 inline-block text-sm text-zinc-500 transition-colors hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        ← 我的游记
      </Link>
      <article>
        <h1 className="text-3xl font-semibold tracking-tight">{entry.title}</h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {formatDate(entry.entry_date ?? entry.created_at)}
        </p>
        <div className="mt-6 flex flex-col gap-4">
          {paragraphs.map((p, i) => (
            <p
              key={i}
              className="text-base leading-7 text-zinc-800 dark:text-zinc-200"
            >
              {p}
            </p>
          ))}
        </div>
      </article>
    </main>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
