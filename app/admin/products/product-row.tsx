"use client";

import { useState, useTransition } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import type { ProductItem } from "@/lib/admin/products";
import { formatRupiah, productPhotoUrl } from "@/lib/format";
import { deleteProduct, moveProduct, setProductPhoto, setSoldOut, updateProduct } from "./actions";
import { compressProductPhoto, removeUploaded, toInt, uploadCompressed } from "./util";

const base = "rounded-card border border-line bg-surface px-3 py-2 text-sm";
const input = `w-full ${base}`;
type Res = { ok: true } | { ok: false; error: string };

export function ProductRow({
  p,
  formId,
  first,
  last,
}: {
  p: ProductItem;
  formId: string;
  first: boolean;
  last: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState(p.name);
  const [price, setPrice] = useState(String(p.price));
  const [category, setCategory] = useState(p.category);
  const [max, setMax] = useState(p.max_per_order ? String(p.max_per_order) : "");
  const [sold, setSold] = useState(p.sold_out);

  const photo = productPhotoUrl(p.photo_path);
  const busy = pending || photoBusy;

  function run(fn: () => Promise<Res>, after?: () => void) {
    setErr(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      after?.();
      router.refresh();
    });
  }

  function openEdit() {
    setName(p.name);
    setPrice(String(p.price));
    setCategory(p.category);
    setMax(p.max_per_order ? String(p.max_per_order) : "");
    setSold(p.sold_out);
    setErr(null);
    setOpen(true);
  }

  function save() {
    const n = toInt(price);
    if (n === null) {
      setErr("Enter a price.");
      return;
    }
    run(
      () =>
        updateProduct(p.id, {
          name,
          price: n,
          category,
          max_per_order: toInt(max) || null,
          sold_out: sold,
        }),
      () => setOpen(false),
    );
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    setErr(null);
    let path: string | null = null;
    try {
      path = await uploadCompressed(formId, await compressProductPhoto(file));
      const r = await setProductPhoto(p.id, path);
      if (!r.ok) throw new Error(r.error);
      router.refresh();
    } catch (error) {
      if (path) await removeUploaded([path]);
      setErr(error instanceof Error ? error.message : "Photo upload failed. Please try again.");
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <li className="space-y-2 rounded-card border border-line bg-surface p-3">
      <div className="flex gap-3">
        <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-card border border-line text-center text-xs text-muted">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={p.name} className="h-full w-full object-cover" />
          ) : (
            "No photo (+ Add)"
          )}
          {photoBusy && (
            <span className="absolute inset-0 flex items-center justify-center bg-surface/80">…</span>
          )}
          <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={onPhoto} />
        </label>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${p.sold_out ? "text-muted line-through" : ""}`}>{p.name}</p>
          <p className="text-sm text-muted">
            {formatRupiah(p.price)}
            {p.max_per_order ? ` · max ${p.max_per_order} per order` : ""}
            {p.sold_out ? " · sold out" : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          <button
            type="button"
            aria-label="Move up"
            disabled={busy || first}
            className={`${base} px-2 py-1 disabled:opacity-40`}
            onClick={() => run(() => moveProduct(p.id, "up"))}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Move down"
            disabled={busy || last}
            className={`${base} px-2 py-1 disabled:opacity-40`}
            onClick={() => run(() => moveProduct(p.id, "down"))}
          >
            ↓
          </button>
        </div>
      </div>

      {!open && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} className={base} onClick={openEdit}>
            Edit
          </button>
          <button
            type="button"
            disabled={busy}
            className={base}
            onClick={() => run(() => setSoldOut(p.id, !p.sold_out))}
          >
            {p.sold_out ? "Back in stock" : "Mark sold out"}
          </button>
          {confirmDelete ? (
            <>
              <span className="text-sm">Delete this product?</span>
              <button
                type="button"
                disabled={busy}
                className={`${base} text-red-600`}
                onClick={() => run(() => deleteProduct(p.id))}
              >
                Yes, delete
              </button>
              <button type="button" className={base} onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} className={base} onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
        </div>
      )}

      {open && (
        <div className="space-y-2 border-t border-line pt-3">
          <input
            aria-label="Name"
            className={input}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              aria-label="Price"
              className={input}
              inputMode="numeric"
              placeholder="Price (Rp)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <input
              aria-label="Category"
              className={input}
              list="product-categories"
              maxLength={40}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <input
              aria-label="Max per order"
              className={`w-36 ${base}`}
              inputMode="numeric"
              placeholder="Max per order"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={sold} onChange={(e) => setSold(e.target.checked)} />
              Sold out
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" className={base} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {err && <p className="text-sm text-red-600">{err}</p>}
    </li>
  );
}
