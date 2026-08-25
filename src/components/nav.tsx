import Link from "next/link";

export function NavLinks({ active }: { active: "gallery" | "entries" }) {
  const base = "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors";
  const activeCls = "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900";
  const idleCls =
    "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800";

  return (
    <nav className="mb-4 flex items-center gap-1">
      <Link
        href="/gallery"
        className={`${base} ${active === "gallery" ? activeCls : idleCls}`}
      >
        相册
      </Link>
      <Link
        href="/entries"
        className={`${base} ${active === "entries" ? activeCls : idleCls}`}
      >
        我的游记
      </Link>
    </nav>
  );
}
