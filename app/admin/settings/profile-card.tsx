"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/avatar";

const base = "rounded-card border border-line bg-surface px-3 py-2 text-sm";
const BUCKET = "member-avatars";
const SIZE = 512;

const fail = (e: { message: string }) =>
  process.env.NODE_ENV === "development" ? e.message : "Something went wrong. Please try again.";

// Centre-crop to a square, shrink to 512 px, encode as webp (jpeg if the browser cannot).
async function squareImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close();
  const toBlob = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  let blob = await toBlob("image/webp", 0.85);
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg", 0.85);
  if (!blob || blob.size > 900 * 1024) throw new Error("That photo is too large. Try another one.");
  return blob;
}

export function ProfileCard({ memberId, memberName }: { memberId: string; memberName: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const [saved, setSaved] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // This card loads and saves its own two fields, apart from the big Save button.
  useEffect(() => {
    let off = false;
    createClient()
      .from("members")
      .select("avatar_path, find_us")
      .eq("id", memberId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (off) return;
        if (error) {
          setMsg({ ok: false, text: fail(error) });
          return;
        }
        setAvatar((data?.avatar_path as string | null) ?? null);
        const t = (data?.find_us as string | null) ?? "";
        setFind(t);
        setSaved(t);
        setLoaded(true);
      });
    return () => {
      off = true;
    };
  }, [memberId]);

  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) {
      setMsg({ ok: false, text: "Pick an image under 15 MB." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const sb = createClient();
    try {
      const blob = await squareImage(file);
      const ext = blob.type === "image/jpeg" ? "jpg" : "webp";
      const path = `${memberId}/avatar-${Date.now()}.${ext}`;
      const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type });
      if (up.error) throw new Error(fail(up.error));
      const upd = await sb.from("members").update({ avatar_path: path }).eq("id", memberId);
      if (upd.error) {
        await sb.storage.from(BUCKET).remove([path]);
        throw new Error(fail(upd.error));
      }
      if (avatar) await sb.storage.from(BUCKET).remove([avatar]); // best effort
      setAvatar(path);
      setMsg({ ok: true, text: "Photo saved." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not use that photo." });
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!avatar) return;
    setBusy(true);
    setMsg(null);
    const sb = createClient();
    const upd = await sb.from("members").update({ avatar_path: null }).eq("id", memberId);
    if (upd.error) {
      setMsg({ ok: false, text: fail(upd.error) });
    } else {
      await sb.storage.from(BUCKET).remove([avatar]); // best effort
      setAvatar(null);
      setMsg({ ok: true, text: "Photo removed." });
      router.refresh();
    }
    setBusy(false);
  }

  async function saveFind() {
    const t = find.trim();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient()
      .from("members")
      .update({ find_us: t || null })
      .eq("id", memberId);
    if (error) {
      setMsg({ ok: false, text: fail(error) });
    } else {
      setFind(t);
      setSaved(t);
      setMsg({ ok: true, text: "Saved." });
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 className="font-semibold">Public profile</h2>
        <p className="text-xs text-muted">Photo and “find us” text. Shown on your about page and the home page.</p>
      </div>

      <div className="flex items-center gap-3">
        <Avatar name={memberName} path={avatar} className="h-20 w-20 text-3xl" />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={base} disabled={busy || !loaded} onClick={() => fileRef.current?.click()}>
            {avatar ? "Change photo" : "Upload photo"}
          </button>
          {avatar && (
            <button type="button" className={base} disabled={busy} onClick={removePhoto}>
              Remove
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Where to find us</span>
        <input
          className={`w-full ${base}`}
          maxLength={200}
          value={find}
          placeholder="Hall A, booth A-01, near the stage"
          onChange={(e) => setFind(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!busy && loaded && find.trim() !== saved) saveFind();
            }
          }}
        />
        <span className="block text-xs text-muted">
          Free text. Leave it empty to show your hall and booth number instead.
        </span>
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy || !loaded || find.trim() === saved}
          onClick={saveFind}
          className="rounded-card bg-primary px-3 py-2 text-sm font-medium text-primary-fg disabled:opacity-60"
        >
          Save text
        </button>
        <p role="status" className={`min-w-0 text-sm ${msg && !msg.ok ? "text-red-600" : "text-muted"}`}>
          {msg?.text}
        </p>
      </div>
    </section>
  );
}
