import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { NavLinks } from "@/components/nav";
import { PhotoUploader } from "@/components/upload/photo-uploader";
import { GenerateJournalButton } from "@/components/gallery/generate-journal-button";
import { TagPhotosButton } from "@/components/gallery/tag-photos-button";
import { PhotoGrid } from "@/components/gallery/photo-grid";
import type { PhotoItem } from "@/lib/types";

export default async function GalleryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("photos")
    .select("id, storage_path, file_name, taken_at")
    .eq("user_id", user.id)
    .order("taken_at", { ascending: false, nullsFirst: false });

  const photos: PhotoItem[] = (data ?? []).map((p) => ({
    id: p.id,
    url: supabase.storage.from("photos").getPublicUrl(p.storage_path).data
      .publicUrl,
    storage_path: p.storage_path,
    taken_at: p.taken_at,
    file_name: p.file_name,
  }));

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            我的相册
          </h1>
          <p className="mt-1 text-sm text-ink-soft">{user.email}</p>
        </div>
        <SignOutButton />
      </header>

      <NavLinks active="gallery" />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <PhotoUploader />
        <TagPhotosButton />
        <GenerateJournalButton />
      </div>

      <PhotoGrid photos={photos} />
    </main>
  );
}
