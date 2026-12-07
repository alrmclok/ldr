"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressUnder, IMAGE_PRESETS } from "@/lib/image/compress";
import { qrisUrl } from "@/lib/format";
import { saveQrisPath } from "./actions";

const MAX_BYTES = Math.floor(2.8 * 1024 * 1024); // bucket limit is 3 MB

export function QrisUpload({
  formId,
  path,
  onUploaded,
}: {
  formId: string;
  path: string | null;
  onUploaded: (path: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = qrisUrl(path);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const small = await compressUnder(file, MAX_BYTES, IMAGE_PRESETS.qris);
      const supabase = createClient();
      const ext = small.name.split(".").pop() || "webp";
      const next = `${formId}/qris-${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage
        .from("qris-images")
        .upload(next, small, { contentType: small.type, upsert: false });
      if (up.error) throw new Error("Upload failed. Please try again.");
      const res = await saveQrisPath(formId, next);
      if (!res.ok) {
        await supabase.storage.from("qris-images").remove([next]);
        throw new Error(res.error);
      }
      if (path) await supabase.storage.from("qris-images").remove([path]); // best effort
      onUploaded(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Your QRIS" className="max-h-56 rounded-card border border-line" />
      ) : (
        <p className="text-sm text-muted">No QRIS image yet.</p>
      )}
      <label className="inline-block cursor-pointer rounded-card border border-line px-3 py-1.5 text-sm">
        {busy ? "Uploading…" : url ? "Replace QRIS image" : "Upload QRIS image"}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={busy}
          onChange={onPick}
        />
      </label>
      <p className="text-xs text-muted">
        Saved right away, no need to press Save. The image is shrunk in your browser first.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
