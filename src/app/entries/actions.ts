"use server";

import { createClient } from "@/lib/supabase/server";
import { polishJournal } from "@/lib/ai";

export async function saveEntryAction(
  entryId: string,
  title: string,
  content: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "请先登录" };

  const { error } = await supabase
    .from("entries")
    .update({
      title: title.trim() || "未命名游记",
      content,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .eq("user_id", user.id);

  return error ? { error: error.message } : {};
}

export async function polishEntryAction(
  entryId: string,
  title: string,
  content: string,
  style: string,
): Promise<{ title?: string; content?: string; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "请先登录" };

  const { data: owned } = await supabase
    .from("entries")
    .select("id")
    .eq("id", entryId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!owned) return { error: "游记不存在" };

  try {
    const result = await polishJournal(title, content, style);
    const { error } = await supabase
      .from("entries")
      .update({
        title: result.title,
        content: result.content,
        updated_at: new Date().toISOString(),
      })
      .eq("id", entryId)
      .eq("user_id", user.id);
    if (error) return { error: error.message };
    return result;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "润色失败，请重试" };
  }
}

export async function setPublishAction(
  entryId: string,
  publish: boolean,
): Promise<{ shareToken?: string | null; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "请先登录" };

  const { data: existing, error: fetchErr } = await supabase
    .from("entries")
    .select("share_token")
    .eq("id", entryId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (fetchErr?.message.includes("share_token")) {
    return { error: "数据库还没升级。请在 SQL Editor 中执行 supabase/migrate-stage3.sql" };
  }
  if (!existing) return { error: "游记不存在" };

  if (!publish) {
    const { error } = await supabase
      .from("entries")
      .update({ status: "draft", updated_at: new Date().toISOString() })
      .eq("id", entryId)
      .eq("user_id", user.id);
    return error ? { error: error.message } : { shareToken: existing.share_token };
  }

    const token = crypto.randomUUID(); // 每次发布都换新 token，旧链接自动作废
  const { error } = await supabase
    .from("entries")
    .update({
      status: "published",
      share_token: token,
      updated_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .eq("user_id", user.id);

  if (error?.message.includes("share_token")) {
    return { error: "数据库还没升级。请在 SQL Editor 中执行 supabase/migrate-stage3.sql" };
  }
  return error ? { error: error.message } : { shareToken: token };
}
