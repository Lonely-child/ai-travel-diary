import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="font-display text-sm tracking-[0.35em] text-accent">旅记</p>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">
        当前没有网络
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-ink-soft">
        应用壳和最近打开过的相册图可以离线查看。恢复网络后再生成游记、上传照片或同步。
      </p>
      <Link
        href="/gallery"
        className="mt-8 flex h-11 items-center rounded-full bg-accent px-5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
      >
        回到相册
      </Link>
    </main>
  );
}
