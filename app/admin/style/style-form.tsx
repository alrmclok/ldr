"use client";

import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  buildTheme, contrast, COLOR_KEYS, COLOR_LABELS, RADIUS_CHOICES,
  type ColorKey, type Overrides, type RadiusChoice,
} from "@/lib/styles/overrides";
import { saveStyle } from "./actions";

const BUCKET = "member-backgrounds";

// Resize to max 1600px wide and step the webp quality down until it is small enough.
async function toWebp(file: File, limit = 300_000): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  let blob: Blob | null = null;
  for (const q of [0.82, 0.7, 0.58, 0.46, 0.36]) {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", q));
    if (blob && blob.size <= limit) return blob;
  }
  if (blob && blob.size <= 2_000_000) return blob;
  throw new Error("That image is too large even after compressing. Try a smaller one.");
}

type Props = {
  memberId: string;
  boothCode: string | null;
  initialCode: string;
  initialOverrides: Overrides;
  styles: { code: string; name: string }[];
};

export function StyleForm({ memberId, boothCode, initialCode, initialOverrides, styles }: Props) {
  const [code, setCode] = useState(initialCode);
  const [ov, setOv] = useState<Overrides>(initialOverrides);
  const [file, setFile] = useState<File | null>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const savedBg = useRef<string | undefined>(initialOverrides.bgImage);

  const setToken = <K extends keyof Overrides>(k: K, v: Overrides[K] | undefined) =>
    setOv((o) => {
      const n = { ...o };
      if (v === undefined) delete n[k];
      else n[k] = v;
      return n;
    });

  // Live preview: a picked local file shows right away, before it is uploaded.
  const effective = useMemo(() => {
    const o = { ...ov };
    if (localUrl) return buildTheme(boothCode, code, o, localUrl);
    return buildTheme(boothCode, code, o);
  }, [ov, code, localUrl, boothCode]);

  const base = useMemo(() => buildTheme(boothCode, code, {}), [boothCode, code]);
  const t = effective.style.tokens;

  const warnings: string[] = [];
  const pairs: [string, string, string][] = [
    [t.fg, t.bg, "Text on page background"],
    [t.fg, t.surface, "Text on cards"],
    [t.primaryFg, t.primary, "Button text on buttons"],
    [t.labelFg, t.label, "Text on category bars"],
  ];
  for (const [a, b, name] of pairs) {
    const c = contrast(a, b);
    if (c !== null && c < 4.5) warnings.push(`${name} is hard to read (contrast ${c.toFixed(1)}, aim for 4.5 or more).`);
  }
  if (effective.bgUrl) warnings.push("With a background image, check on your phone that text stays readable. Use the overlay if not.");

  function pickFile(f: File | null) {
    if (localUrl) URL.revokeObjectURL(localUrl);
    setFile(f);
    setLocalUrl(f ? URL.createObjectURL(f) : null);
  }

  function removeBg() {
    pickFile(null);
    setOv((o) => {
      const n = { ...o };
      delete n.bgImage;
      delete n.bgOverlay;
      delete n.bgOverlayStrength;
      return n;
    });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const next: Overrides = { ...ov };
      if (file) {
        const blob = await toWebp(file);
        const path = `${memberId}/bg-${Date.now()}.webp`;
        const supabase = createClient();
        const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/webp" });
        if (up.error) throw new Error(up.error.message);
        next.bgImage = path;
      }
      const res = await saveStyle({ styleCode: code, overrides: next });
      if (!res.ok) {
        setMsg({ ok: false, text: res.error });
        return;
      }
      // Best effort: drop the old image from storage.
      if (savedBg.current && savedBg.current !== next.bgImage) {
        await createClient().storage.from(BUCKET).remove([savedBg.current]);
      }
      savedBg.current = next.bgImage;
      setOv(next);
      if (localUrl) URL.revokeObjectURL(localUrl);
      setLocalUrl(null);
      setFile(null);
      setMsg({ ok: true, text: "Saved! Your public pages use this style now." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  const hasImage = !!(localUrl || ov.bgImage);

  return (
    <div className="space-y-6">
      {/* Preview */}
      <div className="themed overflow-hidden rounded-lg border border-line" style={effective.vars}>
        {effective.bgUrl && (
          <div
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundImage: effective.overlay
                ? `linear-gradient(${effective.overlay}, ${effective.overlay}), url("${effective.bgUrl}")`
                : `url("${effective.bgUrl}")`,
            }}
          />
        )}
        <div className="space-y-3 p-4">
          <p className="text-sm text-muted">Preview</p>
          <div className="rounded-card border border-line bg-surface p-3">
            <p className="font-medium">Sample product</p>
            <p className="text-sm text-muted">Rp 25.000</p>
            <div className="mt-2 flex gap-2">
              <span className="rounded-card bg-label px-2 py-1 text-xs text-label-fg">Category</span>
              <button type="button" className="rounded-card bg-primary px-3 py-1 text-sm text-primary-fg">Add</button>
            </div>
          </div>
        </div>
      </div>

      {warnings.length > 0 && (
        <ul className="space-y-1 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          {warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      {/* Preset */}
      <section className="space-y-2">
        <h2 className="font-medium">Style preset</h2>
        <select
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full rounded-md border border-line bg-white p-2 text-sm"
        >
          <option value="">Same as the booth{boothCode ? ` (${boothCode})` : ""}</option>
          {styles.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
        <p className="text-xs text-muted">Pick a preset first, then change only what you like below.</p>
      </section>

      {/* Colours */}
      <section className="space-y-2">
        <h2 className="font-medium">Colours</h2>
        <ul className="divide-y divide-line rounded-md border border-line bg-white">
          {COLOR_KEYS.map((k: ColorKey) => {
            const baseVal = base.style.tokens[k];
            const isHex = /^#[0-9a-f]{6}$/i.test(baseVal);
            const current = ov[k] ?? (isHex ? baseVal : "#ffffff");
            return (
              <li key={k} className="flex items-center gap-3 p-2 text-sm">
                <input
                  type="color"
                  value={current}
                  onChange={(e) => setToken(k, e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-line"
                  aria-label={COLOR_LABELS[k]}
                />
                <span className="flex-1">{COLOR_LABELS[k]}</span>
                {ov[k] ? (
                  <button type="button" onClick={() => setToken(k, undefined)} className="text-xs text-muted underline">
                    Reset
                  </button>
                ) : (
                  <span className="text-xs text-muted">from preset</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Radius */}
      <section className="space-y-2">
        <h2 className="font-medium">Corners</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setToken("radius", undefined)}
            className={`rounded-md border px-3 py-1.5 text-sm ${!ov.radius ? "border-black bg-black text-white" : "border-line bg-white"}`}
          >
            From preset
          </button>
          {(Object.keys(RADIUS_CHOICES) as RadiusChoice[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setToken("radius", r)}
              className={`rounded-md border px-3 py-1.5 text-sm capitalize ${ov.radius === r ? "border-black bg-black text-white" : "border-line bg-white"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </section>

      {/* Background image */}
      <section className="space-y-2">
        <h2 className="font-medium">Background image</h2>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm"
        />
        <p className="text-xs text-muted">
          Shown behind the cards. It is compressed in your browser when you save. Cards stay solid so text stays readable.
        </p>
        {hasImage && (
          <div className="space-y-2 rounded-md border border-line bg-white p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span>Overlay</span>
              {(["light", "dark", "none"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setToken("bgOverlay", m)}
                  className={`rounded-md border px-2 py-1 capitalize ${(ov.bgOverlay ?? "light") === m ? "border-black bg-black text-white" : "border-line"}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3">
              <span className="w-20">Strength</span>
              <input
                type="range"
                min={0}
                max={80}
                value={ov.bgOverlayStrength ?? 30}
                onChange={(e) => setToken("bgOverlayStrength", Number(e.target.value))}
                className="flex-1"
              />
              <span className="w-10 text-right">{ov.bgOverlayStrength ?? 30}%</span>
            </label>
            <button type="button" onClick={removeBg} className="text-xs text-muted underline">
              Remove background image
            </button>
          </div>
        )}
      </section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-white/90 p-3 backdrop-blur">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save style"}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
