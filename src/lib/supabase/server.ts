import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * 服务端 Supabase 客户端。
 * 仅在服务端组件 / Server Action / Route Handler 中使用。
 * 会话通过 cookies 读写，多设备登录后各自持有自己的会话。
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 服务端组件渲染期间无法写 cookie，这里忽略；
            // 会话刷新由 src/proxy.ts 负责。
          }
        },
      },
    },
  );
}
