// Runs in the browser. The file picker keeps the original local; only the
// compressed result is uploaded (used by the builder in step 6 and proofs in step 3).
export const IMAGE_PRESETS = {
  product: { maxSize: 800, quality: 0.8 },   // menu cards, about 100-200 KB
  qris: { maxSize: 1200, quality: 0.92 },    // keep the QR sharp so it still scans
  proof: { maxSize: 1280, quality: 0.8 },
} as const;

export async function compressImage(
  file: File,
  preset: { maxSize: number; quality: number } = IMAGE_PRESETS.product,
): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, preset.maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process the image.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", preset.quality),
  );
  if (!blob) throw new Error("Could not compress the image.");

  // Very old browsers may fall back to png; keep the extension honest.
  const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.${ext}`, { type: blob.type });
}

// Tries gentler to harsher settings until the file fits. Always starts again from the
// original, so quality is only lost as much as needed.
export async function compressUnder(
  file: File,
  maxBytes: number,
  preset: { maxSize: number; quality: number } = IMAGE_PRESETS.proof,
): Promise<File> {
  const steps = [
    preset,
    { maxSize: 1000, quality: 0.6 },
    { maxSize: 800, quality: 0.5 },
    { maxSize: 640, quality: 0.4 },
  ];
  let out = await compressImage(file, steps[0]);
  for (const step of steps.slice(1)) {
    if (out.size <= maxBytes) break;
    out = await compressImage(file, step);
  }
  if (out.size > maxBytes) {
    throw new Error("This image is too large. Please choose a smaller screenshot.");
  }
  return out;
}
