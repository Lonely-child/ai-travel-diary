"use client";

/* eslint-disable @next/next/no-img-element -- 照片来自 Supabase 公开 URL，非 next/image 可优化路径 */
import { useState } from "react";

/** 照片「显影」式淡入的图片组件：加载完成后 opacity 0→1（约 300ms）。 */
export function FadeImage({
  src,
  alt = "",
  className = "",
  ...rest
}: React.ImgHTMLAttributes<HTMLImageElement>) {
  const [loaded, setLoaded] = useState(false);

  return (
    <img
      src={src}
      alt={alt}
      {...rest}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      className={`${loaded ? "opacity-100" : "opacity-0"} transition-opacity duration-300 motion-reduce:transition-none ${className}`}
    />
  );
}
