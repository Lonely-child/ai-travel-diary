import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { NavLinks } from "@/components/nav";
import { GenerateJournalButton } from "@/components/gallery/generate-journal-button";
import { syncTrips } from "@/lib/trips";
import type { TripItem } from "@/lib/types";

interface RawTrip {
  id: string;
  title: string | null;
  start_date: string | null;
  end_date: string | null;
  photos: { count: number }[];
  entries: { id: string; title: string | null }[];
}

export default async function EntriesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 先确保照片已按日期归入旅行，再读取列表
  await syncTrips(user.id);

  const { data } = await supabase
    .from("trips")
    .select("id, title, start_date, end_date, photos(count), entries(id, title)")
    .eq("user_id", user.id)
    .order("start_date", { ascending: false, nullsFirst: false });

  const trips: TripItem[] = ((data ?? []) as unknown as RawTrip[]).map((t) => ({
    id: t.id,
    title: t.title,
    start_date: t.start_date,
    end_date: t.end_date,
    photo_count: t.photos?.[0]?.count ?? 0,
    entry: t.entries?.[0] ?? null,
  }));

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">我的游记</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{user.email}</p>
        </div>
        <SignOutButton />
      </header>

      <NavLinks active="entries" />

      {trips.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <p className="text-lg font-medium text-zinc-600 dark:text-zinc-300">
            还没有旅行
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            先去
            <Link className="text-sky-500 hover:underline" href="/gallery">
              相册
            </Link>
            上传照片，系统会按日期自动为你分组成旅行。
          </p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {trips.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </ul>
      )}
    </main>
  );
}

function TripCard({ trip }: { trip: TripItem }) {
  return (
    <li className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-semibold">{trip.title ?? "未命名旅行"}</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {formatRange(trip.start_date, trip.end_date)} · {trip.photo_count} 张照片
          </p>
        </div>
        {trip.entry ? (
          <Link
            href={`/entries/${trip.entry.id}`}
            className="flex h-9 shrink-0 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            阅读游记
          </Link>
        ) : (
          <GenerateJournalButton tripId={trip.id} compact />
        )}
      </div>
      {trip.entry?.title && (
        <p className="mt-3 truncate text-sm text-zinc-600 dark:text-zinc-300">
          {trip.entry.title}
        </p>
      )}
    </li>
  );
}

function formatRange(start: string | null, end: string | null): string {
  const s = formatMD(start);
  const e = formatMD(end);
  if (!s && !e) return "日期未知";
  if (!e || s === e) return s || e;
  return `${s} – ${e}`;
}

function formatMD(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
