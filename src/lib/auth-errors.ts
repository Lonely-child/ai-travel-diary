/** 把 Supabase / 网络错误转成可读中文。 */
export function authErrorMessage(raw: string): string {
  const msg = raw.toLowerCase();
  if (msg.includes("failed to fetch") || msg.includes("fetch")) {
    return "连不上 Supabase。请检查 .env.local 里的 NEXT_PUBLIC_SUPABASE_URL 是否已换成真实项目地址，并重启 npm run dev。";
  }
  if (msg.includes("invalid api key") || msg.includes("jwt")) {
    return "Supabase anon key 无效。请到控制台 Project Settings → API 复制 anon public 填进 .env.local。";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "这个邮箱已经注册过，请直接登录。";
  }
  if (msg.includes("email not confirmed")) {
    return "邮箱尚未验证。本地开发可在 Supabase → Authentication → Providers → Email 中关闭 Confirm email。";
  }
  if (msg.includes("database error saving new user")) {
    return "注册触发器失败。请在 SQL Editor 中执行仓库里的 supabase/schema.sql。";
  }
  if (msg.includes("password") && msg.includes("6")) {
    return "密码至少 6 位。";
  }
  if (msg.includes("invalid login credentials")) {
    return "邮箱或密码不正确。";
  }
  if (msg.includes("unable to validate email")) {
    return "邮箱格式不正确。";
  }
  return raw;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !key) return false;
  if (url.includes("YOUR-PROJECT-REF")) return false;
  if (key === "YOUR-ANON-KEY" || key.includes("YOUR-ANON")) return false;
  return true;
}
