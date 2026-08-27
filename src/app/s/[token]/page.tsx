import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

interface SharedRow {
  id: string;
  title: string | null;
  content: string | null;
  entry_date: string | null;
}

interface SharedPhoto {
  storage_path: string;
  taken_at: string | null;
  file_name: string | null;
}

export default async function SharedEntryPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      token,
    )
  ) {
    notFound();
  }

  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc("get_shared_journal", {
    p_token: token,
  });
  const entry = (Array.isArray(rows) ? rows[0] : rows) as SharedRow | undefined;
  if (error || !entry) notFound();

  const { data: photoRows } = await supabase.rpc("get_shared_journal_photos", {
    p_token: token,
  });
  const photos = ((photoRows ?? []) as SharedPhoto[]).map((p) => ({
    url: supabase.storage.from("photos").getPublicUrl(p.storage_path).data
      .publicUrl,
    file_name: p.file_name,
  }));

  const paragraphs = (entry.content ?? "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <p className="mb-6 text-center text-sm tracking-wide text-zinc-400">旅记</p>
      <article>
        <h1 className="text-3xl font-semibold tracking-tight">{entry.title}</h1>
        {entry.entry_date && (
          <p className="mt-2 text-sm text-zinc-500">
            {formatDate(entry.entry_date)}
          </p>
        )}
        {photos.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {photos.slice(0, 9).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={p.url}
                src={p.url}
                alt={p.file_name ?? ""}
                className="aspect-square w-full rounded-lg object-cover"
              />
            ))}
          </div>
        )}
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
