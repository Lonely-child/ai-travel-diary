"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage, isSupabaseConfigured } from "@/lib/auth-errors";

type Mode = "login" | "signup";

export function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(
        "还没配置 Supabase。请把 .env.local 里的 NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY 换成控制台里的真实值，然后重启 npm run dev。",
      );
      setLoading(false);
      return;
    }

    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) {
        setError(authErrorMessage(error.message));
        setLoading(false);
        return;
      }
      // 邮箱已注册时，部分项目会返回空 identities 而不是报错
      if (data.user?.identities && data.user.identities.length === 0) {
        setError("这个邮箱已经注册过，请直接登录。");
        setLoading(false);
        return;
      }
      // 关闭了 Confirm email 时会直接有 session，可立刻进入相册
      if (data.session) {
        router.push(next);
        router.refresh();
        return;
      }
      router.push(
        "/login?message=" +
          encodeURIComponent(
            "账号已创建。若收不到验证邮件，到 Supabase → Authentication → Providers → Email 关闭 Confirm email 后再登录。",
          ),
      );
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setError(authErrorMessage(error.message));
      setLoading(false);
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {mode === "signup" && (
        <Field label="昵称">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={inputCls}
            placeholder="你的名字（可选）"
            autoComplete="nickname"
          />
        </Field>
      )}

      <Field label="邮箱">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputCls}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </Field>

      <Field label="密码">
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
          placeholder="至少 6 位"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
      </Field>

      {error && (
        <p className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-2 flex h-11 items-center justify-center rounded-lg bg-sky-600 px-4 font-medium text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "请稍候…" : mode === "signup" ? "注册" : "登录"}
      </button>

      <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
        {mode === "login" ? (
          <>
            还没有账号？{" "}
            <Link href="/signup" className="font-medium text-sky-600 hover:underline">
              去注册
            </Link>
          </>
        ) : (
          <>
            已有账号？{" "}
            <Link href="/login" className="font-medium text-sky-600 hover:underline">
              去登录
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-900";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
      {children}
    </label>
  );
}
