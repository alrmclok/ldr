"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatRupiah, productPhotoUrl } from "@/lib/format";
import type { PublicProduct } from "@/lib/forms/types";

const ADD_LABEL = "Tambah";

type Props = {
  products: PublicProduct[];
  cart: Record<string, number>;
  onChange: (productId: string, quantity: number) => void;
  error?: string;
};

export function ProductPicker({ products, cart, onChange, error }: Props) {
  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const p of products) if (!seen.includes(p.category)) seen.push(p.category);
    return seen;
  }, [products]);

  const [active, setActive] = useState(categories[0] ?? "");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searching = searchOpen && query.trim() !== "";

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // highlight the tab of the category you are scrolling through
  useEffect(() => {
    if (searching) return;
    const els = categories
      .map((c) => sectionRefs.current[c])
      .filter((el): el is HTMLElement => !!el);
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.cat ?? "");
        }
      },
      { rootMargin: "-72px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [categories, searching]);

  // keep the active tab visible inside the sideways-scrolling bar
  useEffect(() => {
    const bar = tabsRef.current;
    const btn = tabRefs.current[active];
    if (!bar || !btn) return;
    bar.scrollTo({
      left: btn.offsetLeft - bar.clientWidth / 2 + btn.clientWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
  }, [products, query]);

  if (products.length === 0) {
    return <p className="rounded-card border border-line bg-surface p-4 text-muted">No items yet.</p>;
  }

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-bg/95 px-4 py-2 backdrop-blur">
        <div className="flex items-center gap-2">
          {searchOpen ? (
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items..."
              className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-1.5 text-base outline-none focus:border-primary"
            />
          ) : (
            <div ref={tabsRef} className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  ref={(el) => {
                    tabRefs.current[c] = el;
                  }}
                  onClick={() => sectionRefs.current[c]?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium",
                    active === c
                      ? "border-primary bg-primary text-primary-fg"
                      : "border-line bg-surface",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-label={searchOpen ? "Close search" : "Search items"}
            onClick={() => {
              setSearchOpen((o) => !o);
              setQuery("");
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface"
          >
            {searchOpen ? (
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {searching ? (
        results.length === 0 ? (
          <p className="py-8 text-center text-muted">No items match &ldquo;{query.trim()}&rdquo;.</p>
        ) : (
          <Grid products={results} cart={cart} onChange={onChange} />
        )
      ) : (
        categories.map((c) => (
          <section
            key={c}
            data-cat={c}
            ref={(el) => {
              sectionRefs.current[c] = el;
            }}
            className="scroll-mt-16 pt-4"
          >
            <h3 className="mb-3 rounded-md bg-label px-3 py-1.5 text-sm font-semibold text-label-fg">
              {c}
            </h3>
            <Grid products={products.filter((p) => p.category === c)} cart={cart} onChange={onChange} />
          </section>
        ))
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Grid({
  products,
  cart,
  onChange,
}: {
  products: PublicProduct[];
  cart: Record<string, number>;
  onChange: (id: string, qty: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {products.map((p) => (
        <ProductCard key={p.id} p={p} qty={cart[p.id] ?? 0} onChange={(q) => onChange(p.id, q)} />
      ))}
    </div>
  );
}

function ProductCard({
  p,
  qty,
  onChange,
}: {
  p: PublicProduct;
  qty: number;
  onChange: (qty: number) => void;
}) {
  const photo = productPhotoUrl(p.photo_path);
  const atMax = p.max_per_order !== null && qty >= p.max_per_order;

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-card border border-line bg-surface",
        p.sold_out && "opacity-50 grayscale",
      )}
    >
      <div className="aspect-square bg-line/40">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- already compressed on upload
          <img src={photo} alt={p.name} loading="lazy" decoding="async" className="size-full object-cover" />
        ) : (
          <Placeholder />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5">{p.name}</p>
        <p className="text-sm text-muted">{formatRupiah(p.price)}</p>
        {p.max_per_order && !p.sold_out && (
          <p className="text-xs text-muted">Max {p.max_per_order} per order</p>
        )}
        <div className="mt-auto pt-1.5">
          {p.sold_out ? (
            <p className="py-1.5 text-center text-sm font-medium text-muted">Sold out</p>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => onChange(1)}
              className="w-full rounded-full border border-primary py-1.5 text-sm font-semibold text-primary"
            >
              {ADD_LABEL}
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label={`Remove one ${p.name}`}
                onClick={() => onChange(qty - 1)}
                className="grid size-9 place-items-center rounded-full border border-primary text-lg text-primary"
              >
                &minus;
              </button>
              <span className="min-w-6 text-center font-semibold" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                aria-label={`Add one ${p.name}`}
                disabled={atMax}
                onClick={() => onChange(qty + 1)}
                className="grid size-9 place-items-center rounded-full bg-primary text-lg text-primary-fg disabled:opacity-40"
              >
                +
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Placeholder() {
  return (
    <div className="grid size-full place-items-center text-muted">
      <svg viewBox="0 0 48 48" className="size-12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="8" width="36" height="32" rx="6" />
        <circle cx="18" cy="21" r="4" />
        <path d="M6 34l10-9 8 7 6-5 12 10" />
      </svg>
    </div>
  );
}
