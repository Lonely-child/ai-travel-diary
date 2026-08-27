"use server";

import { createClient } from "@/lib/supabase/server";
import { generateJournal, generateTags } from "@/lib/ai";
import { syncTrips } from "@/lib/trips";

// 单次最多喂给 AI 的照片张数（控制请求体积与成本）
const MAX_PHOTOS = 20;
// 打标签：每批照片数 / 单次最多处理数
const TAG_CHUNK = 10;
const TAG_LIMIT = 30;

type ServerClient = Awaited<ReturnType<typeof createClient>>;

interface TripTarget {
  id: string;
  start_date: string | null;
}

export async function generateJournalAction(
  tripId?: string,
): Promise<{ entryId?: string; created?: number; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "请先登录" };

  // 先把照片按日期自动归入「旅行」
  await syncTrips(user.id);

  // 确定要生成哪些旅行：指定单个 / 所有还没有游记的
  const targets = await resolveTargets(supabase, user.id, tripId);
  if (targets.error) return { error: targets.error };
  if (targets.trips.length === 0) {
    return { error: "没有可生成的旅行（可能都已有游记，或还没有照片）" };
  }

  let firstEntryId: string | undefined;
  let created = 0;
  let lastError: string | undefined;
  for (const trip of targets.trips) {
    try {
      const entryId = await generateForTrip(
        supabase,
        user.id,
        trip.id,
        trip.start_date,
      );
      if (entryId) {
        if (!firstEntryId) firstEntryId = entryId;
        created++;
      }
    } catch (e) {
      lastError = e instanceof Error ? e.message : "生成失败，请重试";
    }
  }

  if (created === 0) return { error: lastError ?? "生成失败，请重试" };
  return { entryId: firstEntryId, created };
}

export async function tagPhotosAction(): Promise<{
  taggedCount?: number;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "请先登录" };

  const { data: photos, error: fetchErr } = await supabase
    .from("photos")
    .select("id, storage_path")
    .eq("user_id", user.id)
    .is("ai_tags", null)
    .order("created_at", { ascending: true })
    .limit(TAG_LIMIT);

  if (fetchErr) return { error: fetchErr.message };
  if (!photos || photos.length === 0) return { error: "没有需要打标签的照片" };

  let tagged = 0;
  for (let i = 0; i < photos.length; i += TAG_CHUNK) {
    const chunk = photos.slice(i, i + TAG_CHUNK);
    const batch = chunk.map((p) => ({
      url: supabase.storage.from("photos").getPublicUrl(p.storage_path).data.publicUrl,
    }));

    let results: { index: number; tags: string[] }[];
    try {
      results = await generateTags(batch);
    } catch (e) {
      if (tagged === 0) {
        return {
          error: e instanceof Error ? e.message : "打标签失败，请重试",
        };
      }
      break;
    }

    for (const r of results) {
      const photo = chunk[r.index];
      if (!photo || !r.tags?.length) continue;
      const { error: updErr } = await supabase
        .from("photos")
        .update({ ai_tags: { tags: r.tags } })
        .eq("id", photo.id);
      if (!updErr) tagged++;
    }
  }

  return { taggedCount: tagged };
}

async function resolveTargets(
  supabase: ServerClient,
  userId: string,
  tripId?: string,
): Promise<{ trips: TripTarget[]; error?: string }> {
  if (tripId) {
    const { data: t } = await supabase
      .from("trips")
      .select("id, start_date")
      .eq("id", tripId)
      .eq("user_id", userId)
      .single();
    if (!t) return { trips: [], error: "旅行不存在" };
    return { trips: [{ id: t.id, start_date: t.start_date }] };
  }

  const { data: trips } = await supabase
    .from("trips")
    .select("id, start_date")
    .eq("user_id", userId);

  const { data: entries } = await supabase
    .from("entries")
    .select("trip_id")
    .eq("user_id", userId)
    .not("trip_id", "is", null);

  const withEntry = new Set((entries ?? []).map((e) => e.trip_id));
  return { trips: (trips ?? []).filter((t) => !withEntry.has(t.id)) };
}

/** 为一次旅行生成游记；已有则更新，否则新建。返回 entry id，失败返回 null。 */
async function generateForTrip(
  supabase: ServerClient,
  userId: string,
  tripId: string,
  startDate: string | null,
): Promise<string | null> {
  const { data: photos, error: fetchErr } = await supabase
    .from("photos")
    .select("storage_path, taken_at, exif")
    .eq("user_id", userId)
    .eq("trip_id", tripId)
    .order("taken_at", { ascending: true, nullsFirst: false });

  if (fetchErr || !photos || photos.length === 0) return null;

  const batch = photos.slice(0, MAX_PHOTOS).map((p) => {
    const exif = (p.exif ?? {}) as { gps?: { latitude?: number; longitude?: number } };
    return {
      url: supabase.storage.from("photos").getPublicUrl(p.storage_path).data.publicUrl,
      takenAt: p.taken_at,
      latitude: exif.gps?.latitude ?? null,
      longitude: exif.gps?.longitude ?? null,
    };
  });

  const result = await generateJournal(batch);

  // 一次旅行对应一篇游记：已有则更新，否则新建
  const { data: existing } = await supabase
    .from("entries")
    .select("id")
    .eq("user_id", userId)
    .eq("trip_id", tripId)
    .limit(1);

  if (existing && existing.length > 0) {
    const id = existing[0].id;
    const { error: updErr } = await supabase
      .from("entries")
      .update({ title: result.title, content: result.content, status: "draft" })
      .eq("id", id);
    return updErr ? null : id;
  }

  const { data: entry, error: insErr } = await supabase
    .from("entries")
    .insert({
      user_id: userId,
      trip_id: tripId,
      title: result.title,
      content: result.content,
      entry_date: startDate,
      status: "draft",
    })
    .select("id")
    .single();

  return insErr || !entry ? null : entry.id;
}
