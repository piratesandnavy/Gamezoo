import { supabase } from "@/integrations/supabase/client";

/** Downscale an image to a square WebP (fallback JPEG) of `size` px. */
export async function compressAvatar(src: Blob | string, size = 256): Promise<Blob> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    const blob = (type: string) =>
      new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.82));
    const out = (await blob("image/webp")) ?? (await blob("image/jpeg"));
    if (!out) throw new Error("Could not compress image");
    return out;
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}

/** Compress + upload to the avatars bucket; returns a cache-busted public URL. */
export async function uploadAvatar(userId: string, src: Blob | string): Promise<string> {
  const blob = await compressAvatar(src);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar.${ext}`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: "31536000" });
  if (error) throw error;
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}
