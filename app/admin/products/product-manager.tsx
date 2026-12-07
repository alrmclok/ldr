"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProductItem } from "@/lib/admin/products";
import { moveCategory } from "./actions";
import { AddProducts } from "./add-products";
import { ProductRow } from "./product-row";

const base = "rounded-card border border-line bg-surface px-3 py-1 text-sm";

export function ProductManager({ formId, products }: { formId: string; products: ProductItem[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  // Products arrive sorted. Categories follow their first product, like the menu does.
  const groups = new Map<string, ProductItem[]>();
  for (const p of products) {
    const g = groups.get(p.category);
    if (g) g.push(p);
    else groups.set(p.category, [p]);
  }
  const categories = [...groups.keys()];

  function move(category: string, dir: "up" | "down") {
    setErr(null);
    start(async () => {
      const r = await moveCategory(formId, category, dir);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <datalist id="product-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <AddProducts formId={formId} defaultCategory={categories[0] ?? ""} />

      {err && <p className="text-sm text-red-600">{err}</p>}

      {products.length === 0 ? (
        <p className="text-sm text-muted">No products yet. Add your first ones above.</p>
      ) : (
        categories.map((c, ci) => {
          const list = groups.get(c) ?? [];
          return (
            <section key={c} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">
                  {c} <span className="text-sm font-normal text-muted">({list.length})</span>
                </h2>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${c} up`}
                    disabled={pending || ci === 0}
                    className={`${base} disabled:opacity-40`}
                    onClick={() => move(c, "up")}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${c} down`}
                    disabled={pending || ci === categories.length - 1}
                    className={`${base} disabled:opacity-40`}
                    onClick={() => move(c, "down")}
                  >
                    ↓
                  </button>
                </div>
              </div>
              <ul className="space-y-2">
                {list.map((p, i) => (
                  <ProductRow
                    key={p.id}
                    p={p}
                    formId={formId}
                    first={i === 0}
                    last={i === list.length - 1}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
