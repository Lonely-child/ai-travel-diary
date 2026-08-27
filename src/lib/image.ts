// 浏览器端图片工具：EXIF 提取 + 压缩。
// 仅在前端调用，依赖浏览器 API（createImageBitmap / canvas / File）。

export interface PhotoGps {
  latitude: number;
  longitude: number;
}

export interface PhotoExif {
  takenAt: Date | null;
  gps: PhotoGps | null;
}

/** 从原始照片文件读取拍摄时间与 GPS 坐标（供时间线/地图使用）。
 *  拍摄时间缺失时，兜底用文件修改时间（file.lastModified）。 */
export async function extractExif(file: File): Promise<PhotoExif> {
  // 兜底：EXIF 没有拍摄时间时，用文件修改时间（非真实拍摄时间，精度稍差）
  const fallbackTime = Number.isFinite(file.lastModified)
    ? new Date(file.lastModified)
    : null;

  try {
    const exifr = (await import("exifr")).default;

    const [gps, meta] = await Promise.all([
      exifr.gps(file).catch(() => null),
      exifr
        .parse(file, ["DateTimeOriginal", "CreateDate"])
        .catch(() => null),
    ]);

    const exifDate = toDate(meta?.DateTimeOriginal ?? meta?.CreateDate);

    return {
      takenAt: exifDate ?? fallbackTime,
      gps:
        gps &&
        typeof gps.latitude === "number" &&
        typeof gps.longitude === "number"
          ? { latitude: gps.latitude, longitude: gps.longitude }
          : null,
    };
  } catch {
    return { takenAt: fallbackTime, gps: null };
  }
}

/**
 * 压缩图片到最长边 maxDim、JPEG 质量 quality，返回 Blob。
 * iPhone HEIC：先尝试浏览器原生解码；失败再用 heic-to 转成 JPEG 再压缩。
 */
export async function compressImage(
  file: File,
  maxDim = 1600,
  quality = 0.82,
): Promise<Blob> {
  const bitmap = await decodeImage(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("canvas 不可用");
  }

  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("图片编码失败"))),
      "image/jpeg",
      quality,
    );
  });
}

function isHeicLike(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

async function decodeImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const { heicTo, isHeic } = await import("heic-to/next");
    const looksHeic = isHeicLike(file) || (await isHeic(file));
    if (!looksHeic) {
      throw new Error("无法读取这张图片，请换一张再试");
    }
    try {
      return await heicTo({
        blob: file,
        type: "bitmap",
        options: { imageOrientation: "from-image" },
      });
    } catch {
      throw new Error(
        "HEIC 转换失败。请在 iPhone 上用「兼容性最佳」导出，或先转成 JPEG 再上传",
      );
    }
  }
}

function toDate(v: unknown): Date | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}
