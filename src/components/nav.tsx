import Link from "next/link";

export function NavLinks({
  active,
}: {
  active: "gallery" | "entries" | "journey";
}) {
  const base = "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors";
  const activeCls = "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900";
  const idleCls =
    "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800";

  const items = [
    { href: "/gallery", key: "gallery" as const, label: "相册" },
    { href: "/entries", key: "entries" as const, label: "我的游记" },
    { href: "/journey", key: "journey" as const, label: "足迹" },
  ];

  return (
    <nav className="mb-4 flex items-center gap-1">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          className={`${base} ${active === item.key ? activeCls : idleCls}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
