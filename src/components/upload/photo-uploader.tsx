"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage, extractExif } from "@/lib/image";

export function PhotoUploader() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneCount, setDoneCount] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function handleFiles(files: FileList | null) {
    // 关键：立即把 FileList 转成数组快照。onChange 里随后会清空 input.value，
    // 某些浏览器会把 FileList 一并清空，导致异步阶段读到的 files.length 变成 0。
    const fileArray = files ? Array.from(files) : [];
    if (fileArray.length === 0) return;

    setUploading(true);
    setError(null);
    setDoneCount(null);
    setProgress({ done: 0, total: fileArray.length });

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      console.error("[upload] 未获取到登录会话");
      setError("未获取到登录会话，请退出后重新登录再试");
      setUploading(false);
      setProgress(null);
      return;
    }

    let ok = 0;
    let firstErr: string | null = null;

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      try {
        const exif = await extractExif(file);
        const blob = await compressImage(file);
        const path = `${user.id}/${crypto.randomUUID()}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from("photos")
          .upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (uploadError) throw uploadError;

        const { error: insertError } = await supabase.from("photos").insert({
          user_id: user.id,
          storage_path: path,
          file_name: file.name,
          mime_type: "image/jpeg",
          size_bytes: blob.size,
          taken_at: exif.takenAt ? exif.takenAt.toISOString() : null,
          exif: exif.gps ? { gps: exif.gps } : null,
        });
        if (insertError) throw insertError;

        ok++;
      } catch (e) {
        console.error(`[upload] 第 ${i + 1} 张「${file.name}」上传失败:`, e);
        if (!firstErr) firstErr = (e as Error)?.message || String(e);
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }

    setUploading(false);
    setProgress(null);
    if (firstErr) setError(firstErr);
    else setDoneCount(ok);
    router.refresh();
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {uploading
          ? progress
            ? `上传中 ${progress.done}/${progress.total}…`
            : "上传中…"
          : "＋ 上传照片"}
      </button>

      {doneCount !== null && (
        <p className="mt-3 rounded-lg bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          已成功上传 {doneCount} 张照片
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
