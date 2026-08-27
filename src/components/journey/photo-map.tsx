"use client";

import { useEffect, useRef } from "react";
import type { PhotoItem } from "@/lib/types";
import "leaflet/dist/leaflet.css";

export function PhotoMap({ photos }: { photos: PhotoItem[] }) {
  const elRef = useRef<HTMLDivElement>(null);
  const signature = photos
    .map((p) => `${p.id}:${p.latitude ?? ""}:${p.longitude ?? ""}`)
    .join("|");

  useEffect(() => {
    const points = photos.filter(
      (p) => p.latitude != null && p.longitude != null,
    ) as (PhotoItem & { latitude: number; longitude: number })[];
    if (!elRef.current || points.length === 0) return;
    const el = elRef.current;
    let map: { remove: () => void } | null = null;
    let cancelled = false;

    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el) return;

      const latlngs = points.map((p) => [p.latitude, p.longitude] as [number, number]);
      const instance = L.map(el, { scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
      }).addTo(instance);

      const pin = L.divIcon({
        className: "",
        html: `<span style="display:block;width:14px;height:14px;border-radius:999px;background:#0284c7;border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      points.forEach((p) => {
        L.marker([p.latitude, p.longitude], { icon: pin })
          .addTo(instance)
          .bindPopup(
            `<div style="max-width:160px"><img src="${p.url}" alt="" style="width:100%;border-radius:6px;display:block" /><p style="margin:6px 0 0;font-size:12px">${escapeHtml(p.file_name ?? "")}</p></div>`,
          );
      });

      if (latlngs.length === 1) instance.setView(latlngs[0], 12);
      else instance.fitBounds(L.latLngBounds(latlngs), { padding: [28, 28] });

      map = instance;
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [photos, signature]);

  const hasGps = photos.some((p) => p.latitude != null && p.longitude != null);
  if (!hasGps) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-10 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
        这些照片没有 GPS 信息。用手机原图上传（不要先被社交软件压缩）更容易带上位置。
      </p>
    );
  }

  return (
    <div
      ref={elRef}
      className="h-[380px] w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
    />
  );
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
