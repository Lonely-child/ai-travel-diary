import "server-only";
import { createClient } from "@/lib/supabase/server";

// 相邻照片拍摄间隔超过 48 小时，视为两次不同的旅行
const GAP_HOURS = 48;

interface Cluster {
  start: Date;
  end: Date;
  photoIds: string[];
}

/**
 * 把用户的所有照片按拍摄时间聚类成「旅行」，并同步到 trips 表：
 * - 按时间排序，相邻照片间隔 > 48h 就切成新的旅行；
 * - 每次先清空照片的 trip_id，再按最新分组重新挂接（用户可能改过日期）；
 * - 同一起止日期的旅行复用已有记录，避免重复创建。
 * 幂等，可重复调用。返回本次分出的旅行数。
 */
export async function syncTrips(userId: string): Promise<number> {
  const supabase = await createClient();

  const { data: photos } = await supabase
    .from("photos")
    .select("id, taken_at")
    .eq("user_id", userId)
    .order("taken_at", { ascending: true, nullsFirst: false });

  if (!photos || photos.length === 0) return 0;

  const clusters = clusterPhotos(photos as { id: string; taken_at: string | null }[]);
  if (clusters.length === 0) return 0;

  await supabase.from("photos").update({ trip_id: null }).eq("user_id", userId);

  for (const c of clusters) {
    const start = toDateStr(c.start);
    const end = toDateStr(c.end);

    const { data: existing } = await supabase
      .from("trips")
      .select("id")
      .eq("user_id", userId)
      .eq("start_date", start)
      .eq("end_date", end)
      .limit(1);

    let tripId: string;
    if (existing && existing.length > 0) {
      tripId = existing[0].id;
    } else {
      const { data: created, error } = await supabase
        .from("trips")
        .insert({
          user_id: userId,
          title: tripTitle(c),
          start_date: start,
          end_date: end,
        })
        .select("id")
        .single();
      if (error || !created) continue;
      tripId = created.id;
    }

    await supabase.from("photos").update({ trip_id: tripId }).in("id", c.photoIds);
  }

  return clusters.length;
}

function clusterPhotos(photos: { id: string; taken_at: string | null }[]): Cluster[] {
  const dated = photos
    .filter((p) => p.taken_at)
    .sort((a, b) => new Date(a.taken_at!).getTime() - new Date(b.taken_at!).getTime());

  const clusters: Cluster[] = [];
  let cur: Cluster | null = null;

  for (const p of dated) {
    const t = new Date(p.taken_at!);
    if (!cur) {
      cur = { start: t, end: t, photoIds: [p.id] };
      clusters.push(cur);
      continue;
    }
    const gapHours = (t.getTime() - cur.end.getTime()) / 3_600_000;
    if (gapHours <= GAP_HOURS) {
      cur.end = t;
      cur.photoIds.push(p.id);
    } else {
      cur = { start: t, end: t, photoIds: [p.id] };
      clusters.push(cur);
    }
  }

  return clusters;
}

function tripTitle(c: Cluster): string {
  const s = formatMD(c.start);
  const e = formatMD(c.end);
  return s === e ? s : `${s}–${e}`;
}

function formatMD(d: Date): string {
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function toDateStr(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
