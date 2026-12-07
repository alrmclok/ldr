// Browser-side helpers for product photos.
import { createClient } from "@/lib/supabase/client";
import { compressUnder, IMAGE_PRESETS } from "@/lib/image/compress";

const BUCKET = "product-photos";
const MAX_BYTES = Math.floor(1.8 * 1024 * 1024); // bucket limit is 2 MB
export const MAX_DRAFTS = 60; // keep in sync with MAX_NEW_PRODUCTS in lib/admin/products.ts

export const compressProductPhoto = (file: File) =>
  compressUnder(file, MAX_BYTES, IMAGE_PRESETS.product);

// Uploads an already compressed file. Returns its storage path.
export async function uploadCompressed(formId: string, file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "webp";
  const path = `${formId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await createClient()
    .storage.from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Photo upload failed. Please try again.");
  return path;
}

// Cleanup after a failed save. Never throws.
export async function removeUploaded(paths: string[]) {
  if (paths.length === 0) return;
  try {
    await createClient().storage.from(BUCKET).remove(paths);
  } catch {
    /* best effort */
  }
}

// "15.000" or "Rp 15000" -> 15000, empty -> null
export function toInt(s: string): number | null {
  const d = s.replace(/\D/g, "");
  return d ? Number(d) : null;
}

export const titleFromFile = (name: string) =>
  name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
