import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { NavLinks } from "@/components/nav";
import { PhotoMap } from "@/components/journey/photo-map";
import type { PhotoItem } from "@/lib/types";

export default async function JourneyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("photos")
    .select("id, storage_path, file_name, taken_at, exif")
    .eq("user_id", user.id)
    .order("taken_at", { ascending: true, nullsFirst: false });

  const photos: PhotoItem[] = (data ?? []).map((p) => {
    const gps = gpsOf(p.exif);
    return {
      id: p.id,
      url: supabase.storage.from("photos").getPublicUrl(p.storage_path).data.publicUrl,
      storage_path: p.storage_path,
      taken_at: p.taken_at,
      file_name: p.file_name,
      latitude: gps.latitude,
      longitude: gps.longitude,
    };
  });

  const groups = groupByDate(photos);
  const withGps = photos.filter((p) => p.latitude != null && p.longitude != null).length;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">足迹</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {photos.length} 张照片
            {withGps > 0 ? ` · ${withGps} 张带位置` : ""}
          </p>
        </div>
        <SignOutButton />
      </header>

      <NavLinks active="journey" />

      {photos.length === 0 ? (
        <p className="mt-16 text-center text-sm text-zinc-500">
          还没有照片。先去相册上传，拍摄时间会排成时间线，带 GPS 的会显示在地图上。
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-8 lg:flex-row">
          <section className="lg:w-[46%]">
            <h2 className="mb-3 text-sm font-medium text-zinc-500">时间线</h2>
            <ol className="relative ml-2 border-l border-zinc-200 pl-5 dark:border-zinc-800">
              {groups.map((g) => (
                <li key={g.key} className="mb-8">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-sky-500" />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                    {g.label} · {g.items.length} 张
                  </p>
                  <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
                    {g.items.map((p) => (
                      <a
                        key={p.id}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-200 dark:bg-zinc-800"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.url}
                          alt={p.file_name ?? ""}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="min-w-0 flex-1">
            <h2 className="mb-3 text-sm font-medium text-zinc-500">地图</h2>
            <PhotoMap photos={photos} />
          </section>
        </div>
      )}
    </main>
  );
}

function gpsOf(exif: unknown): { latitude: number | null; longitude: number | null } {
  const gps = (exif as { gps?: { latitude?: number; longitude?: number } } | null)?.gps;
  const latitude = typeof gps?.latitude === "number" ? gps.latitude : null;
  const longitude = typeof gps?.longitude === "number" ? gps.longitude : null;
  return { latitude, longitude };
}

function groupByDate(photos: PhotoItem[]) {
  const map = new Map<string, { key: string; label: string; items: PhotoItem[] }>();
  for (const p of photos) {
    const { key, label } = formatDate(p.taken_at);
    let g = map.get(key);
    if (!g) {
      g = { key, label, items: [] };
      map.set(key, g);
    }
    g.items.push(p);
  }
  return Array.from(map.values());
}

function formatDate(iso: string | null): { key: string; label: string } {
  if (!iso) return { key: "unknown", label: "日期未知" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { key: "unknown", label: "日期未知" };
  return {
    key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`,
    label: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
  };
}
