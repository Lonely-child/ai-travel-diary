import type { PhotoItem } from "@/lib/types";
import { PhotoActions } from "./photo-actions";
import { FadeImage } from "@/components/ui/fade-image";

interface PhotoGroup {
  key: string;
  label: string;
  items: PhotoItem[];
}

export function PhotoGrid({ photos }: { photos: PhotoItem[] }) {
  if (photos.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-3 text-center">
        <p className="font-display text-2xl font-medium text-ink">
          还没有照片
        </p>
        <p className="text-sm text-ink-soft">
          点击上方「上传照片」，从你的旅途中挑几张开始记录吧
        </p>
      </div>
    );
  }

  const groups = groupByDate(photos);

  return (
    <div className="mt-8 flex flex-col gap-10">
      {groups.map((g) => (
        <section key={g.key}>
          <h2 className="mb-3 font-display text-base text-ink-soft">
            {g.label} · {g.items.length} 张
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {g.items.map((p, i) => (
              <div
                key={p.id}
                className="rise relative aspect-square overflow-hidden rounded-lg bg-paper-deep"
                style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              >
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block h-full w-full"
                >
                  <FadeImage
                    src={p.url}
                    alt={p.file_name ?? "照片"}
                    className="h-full w-full object-cover"
                  />
                </a>
                <div className="absolute inset-x-0 bottom-0 p-1.5">
                  <PhotoActions
                    photoId={p.id}
                    storagePath={p.storage_path}
                    takenAt={p.taken_at}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** 按拍摄日期分组（照片已按时间倒序传入）。 */
function groupByDate(photos: PhotoItem[]): PhotoGroup[] {
  const map = new Map<string, PhotoGroup>();

  for (const p of photos) {
    const { key, label } = formatDate(p.taken_at);
    let group = map.get(key);
    if (!group) {
      group = { key, label, items: [] };
      map.set(key, group);
    }
    group.items.push(p);
  }

  return Array.from(map.values());
}

function formatDate(iso: string | null): { key: string; label: string } {
  if (!iso) return { key: "unknown", label: "未标注日期" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { key: "unknown", label: "未标注日期" };
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return { key: `${y}-${m}-${day}`, label: `${y}年${m}月${day}日` };
}
