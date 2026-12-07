"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createProducts } from "./actions";
import {
  MAX_DRAFTS,
  compressProductPhoto,
  removeUploaded,
  titleFromFile,
  toInt,
  uploadCompressed,
} from "./util";

const base = "rounded-card border border-line bg-surface px-3 py-2 text-sm";
const input = `w-full ${base}`;

type Draft = {
  key: string;
  file: File | null; // already compressed
  preview: string | null;
  name: string;
  price: string;
  category: string;
  max: string;
  soldOut: boolean;
};

const blank = (category: string): Draft => ({
  key: crypto.randomUUID(),
  file: null,
  preview: null,
  name: "",
  price: "",
  category,
  max: "",
  soldOut: false,
});

export function AddProducts({ formId, defaultCategory }: { formId: string; defaultCategory: string }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [bulkCat, setBulkCat] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bulkRef = useRef<HTMLInputElement>(null);

  const patch = (key: string, p: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)));

  function drop(key: string) {
    const d = drafts.find((x) => x.key === key);
    if (d?.preview) URL.revokeObjectURL(d.preview);
    setDrafts((ds) => ds.filter((x) => x.key !== key));
  }

  function addBlank() {
    if (drafts.length >= MAX_DRAFTS) return setError(`Add at most ${MAX_DRAFTS} products at a time.`);
    setError(null);
    setDrafts((ds) => [...ds, blank(bulkCat.trim() || defaultCategory)]);
  }

  async function onBulk(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    if (drafts.length + files.length > MAX_DRAFTS) {
      return setError(`Add at most ${MAX_DRAFTS} products at a time.`);
    }
    setError(null);
    setBusy(true);
    const added: Draft[] = [];
    const problems: string[] = [];
    for (let i = 0; i < files.length; i++) {
      setStatus(`Preparing photo ${i + 1} of ${files.length}…`);
      try {
        const small = await compressProductPhoto(files[i]);
        added.push({
          ...blank(bulkCat.trim() || defaultCategory),
          file: small,
          preview: URL.createObjectURL(small),
          name: titleFromFile(files[i].name),
        });
      } catch (err) {
        problems.push(`${files[i].name}: ${err instanceof Error ? err.message : "could not be read."}`);
      }
    }
    setDrafts((ds) => [...ds, ...added]);
    if (problems.length) setError(problems.join(" "));
    setStatus(null);
    setBusy(false);
  }

  async function attach(key: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const small = await compressProductPhoto(file);
      const old = drafts.find((d) => d.key === key)?.preview;
      if (old) URL.revokeObjectURL(old);
      patch(key, { file: small, preview: URL.createObjectURL(small) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo could not be read.");
    }
  }

  async function saveAll() {
    setError(null);
    const items: {
      name: string;
      price: number;
      category: string;
      max_per_order: number | null;
      sold_out: boolean;
    }[] = [];
    for (const [i, d] of drafts.entries()) {
      const price = toInt(d.price);
      if (!d.name.trim()) return setError(`Row ${i + 1}: give the product a name.`);
      if (price === null) return setError(`Row ${i + 1}: enter a price.`);
      if (!d.category.trim()) return setError(`Row ${i + 1}: pick a category.`);
      items.push({
        name: d.name.trim(),
        price,
        category: d.category.trim(),
        max_per_order: toInt(d.max) || null,
        sold_out: d.soldOut,
      });
    }

    setBusy(true);
    const uploaded: string[] = [];
    try {
      const rows = [];
      for (const [i, d] of drafts.entries()) {
        let photo_path: string | null = null;
        if (d.file) {
          setStatus(`Uploading photo ${i + 1} of ${drafts.length}…`);
          photo_path = await uploadCompressed(formId, d.file);
          uploaded.push(photo_path);
        }
        rows.push({ ...items[i], photo_path });
      }
      setStatus("Saving…");
      const res = await createProducts(formId, rows);
      if (!res.ok) throw new Error(res.error);
      drafts.forEach((d) => d.preview && URL.revokeObjectURL(d.preview));
      setDrafts([]);
      router.refresh();
    } catch (err) {
      await removeUploaded(uploaded);
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setStatus(null);
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 className="font-semibold">Add products</h2>
        <p className="text-xs text-muted">
          Pick many photos at once, then fill in the name and price for each. Photos are shrunk in your
          browser before upload.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1">
          <span className="text-xs text-muted">Category for new rows</span>
          <input
            className={input}
            list="product-categories"
            maxLength={40}
            placeholder={defaultCategory || "For example Keychain or a fandom"}
            value={bulkCat}
            onChange={(e) => setBulkCat(e.target.value)}
          />
        </label>
        <button type="button" disabled={busy} className={base} onClick={() => bulkRef.current?.click()}>
          Add photos
        </button>
        <button type="button" disabled={busy} className={base} onClick={addBlank}>
          Add one
        </button>
        <input ref={bulkRef} type="file" accept="image/*" multiple className="hidden" onChange={onBulk} />
      </div>

      {drafts.length > 0 && (
        <div className="space-y-2">
          {drafts.length > 1 && bulkCat.trim() && (
            <button
              type="button"
              className={base}
              onClick={() => setDrafts((ds) => ds.map((d) => ({ ...d, category: bulkCat.trim() })))}
            >
              Use “{bulkCat.trim()}” for all rows
            </button>
          )}
          {drafts.map((d, i) => (
            <div key={d.key} className="space-y-2 rounded-card border border-line p-3">
              <div className="flex gap-3">
                <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-card border border-line text-center text-xs text-muted">
                  {d.preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.preview} alt="" className="h-full w-full object-cover" />
                  ) : (
                    "Add photo"
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => attach(d.key, e)} />
                </label>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    aria-label={`Name, row ${i + 1}`}
                    className={input}
                    maxLength={80}
                    placeholder="Product name"
                    value={d.name}
                    onChange={(e) => patch(d.key, { name: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      aria-label={`Price, row ${i + 1}`}
                      className={input}
                      inputMode="numeric"
                      placeholder="Price (Rp)"
                      value={d.price}
                      onChange={(e) => patch(d.key, { price: e.target.value })}
                    />
                    <input
                      aria-label={`Category, row ${i + 1}`}
                      className={input}
                      list="product-categories"
                      maxLength={40}
                      placeholder="Category"
                      value={d.category}
                      onChange={(e) => patch(d.key, { category: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    aria-label={`Max per order, row ${i + 1}`}
                    className={`w-32 ${base}`}
                    inputMode="numeric"
                    placeholder="Max per order"
                    value={d.max}
                    onChange={(e) => patch(d.key, { max: e.target.value })}
                  />
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={d.soldOut}
                      onChange={(e) => patch(d.key, { soldOut: e.target.checked })}
                    />
                    Sold out
                  </label>
                </div>
                <button type="button" className={base} onClick={() => drop(d.key)}>
                  Remove row
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={saveAll}
            className="w-full rounded-card bg-primary px-4 py-2.5 text-sm font-medium text-primary-fg disabled:opacity-60"
          >
            {busy ? (status ?? "Working…") : `Save ${drafts.length} product${drafts.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      {status && drafts.length === 0 && <p className="text-sm text-muted">{status}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
