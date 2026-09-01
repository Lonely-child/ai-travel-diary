import { AuthForm } from "@/components/auth/auth-form";

export default function SignupPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="mb-1 text-center font-display text-5xl font-semibold tracking-tight">
          创建账号
        </h1>
        <p className="mb-8 text-center text-sm text-ink-soft">
          开始记录你的旅程
        </p>

        <AuthForm mode="signup" next="/gallery" />
      </div>
    </main>
  );
}
