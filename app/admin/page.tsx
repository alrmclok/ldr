import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getAdminContext } from "@/lib/admin/context";
import { STALE_HOURS, STATUS_ORDER } from "@/lib/admin/constants";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderItem } from "@/lib/orders";
import { cn } from "@/lib/cn";
import { pickupLabel } from "@/lib/pickup";
import { AdminHeader } from "./admin-header";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Orders" };

type Search = Promise<Record<string, string | string[] | undefined>>;

type Row = {
  id: string;
  order_code: string;
  buyer_name: string;
  items: OrderItem[];
  total: number;
  pickup_day: number;
  payment_mode: string;
  status: string;
  picked_up: boolean;
  created_at: string;
  forms: { title: string; members: { name: string } | null } | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const inputCls = "w-full rounded-card border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  // Cache Components: anything reading the session must sit inside Suspense.
  return (
    <Suspense fallback={<p className="p-6 text-muted">Loading...</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

function href(current: Record<string, string>, override: Record<string, string>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...override })) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `/admin?${s}` : "/admin";
}

async function Dashboard({ searchParams }: { searchParams: Search }) {
  await connection(); // we read the current time below, so this part renders per request
  const sp = await searchParams;
  const { supabase, isOwner, member, readOnly, who } = await getAdminContext();

  const status = (STATUS_ORDER as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "";
  const day = ["0", "1", "2"].includes(one(sp.day)) ? one(sp.day) : "";
  const mode = Object.hasOwn(PAYMENT_LABEL, one(sp.mode)) ? one(sp.mode) : "";
  const picked = one(sp.picked) === "yes" || one(sp.picked) === "no" ? one(sp.picked) : "";
  const formId = UUID.test(one(sp.form)) ? one(sp.form) : "";
  const stale = one(sp.stale) === "1" ? "1" : "";
  const q = one(sp.q).trim().slice(0, 60);
  const current = { q, status, day, mode, picked, form: formId, stale };

  if (!isOwner && !member) {
    return (
      <>
        <AdminHeader who={who} viewOnly={readOnly} />
        <main className="mx-auto max-w-md p-6 text-sm text-muted">
          This account is not linked to a member yet. Ask whoever set up your account to link it.
        </main>
      </>
    );
  }

  let query = supabase
    .from("orders")
    .select(
      "id, order_code, buyer_name, items, total, pickup_day, payment_mode, status, picked_up, created_at, forms(title, members(name))",
    )
    .order("created_at", { ascending: false })
    .limit(1000);
  if (formId) query = query.eq("form_id", formId);
  if (day) query = query.eq("pickup_day", Number(day));
  if (mode) query = query.eq("payment_mode", mode);

  const [ordersRes, formsRes] = await Promise.all([
    query,
    isOwner ? supabase.from("forms").select("id, title, members(name)").order("title") : Promise.resolve(null),
  ]);
  if (ordersRes.error) {
    return (
      <>
        <AdminHeader who={who} viewOnly={readOnly} />
        <main className="mx-auto max-w-md p-6 text-sm text-red-700">
          Could not load orders: {ordersRes.error.message}
        </main>
      </>
    );
  }
  const rows = (ordersRes.data ?? []) as unknown as Row[];
  const forms = (formsRes?.data ?? []) as unknown as { id: string; title: string; members: { name: string } | null }[];

  // The rest of the filtering happens here: a booth has a few hundred orders at most.
  const staleBefore = Date.now() - STALE_HOURS * 3600 * 1000;
  const isStale = (r: Row) =>
    (r.status === "awaiting_payment" || r.status === "pending_review") &&
    new Date(r.created_at).getTime() < staleBefore;
  const needle = q.toLowerCase();
  const base = rows.filter(
    (r) =>
      (!picked || (picked === "yes") === r.picked_up) &&
      (!stale || isStale(r)) &&
      (!needle || r.order_code.toLowerCase().includes(needle) || r.buyer_name.toLowerCase().includes(needle)),
  );
  const counts: Record<string, number> = {};
  for (const r of base) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const shown = status ? base.filter((r) => r.status === status) : base;

  const summary = (r: Row) => r.items.map((i) => `${i.quantity}× ${i.name}`).join(", ");
  const tags = (r: Row) =>
    [PAYMENT_LABEL[r.payment_mode] ?? r.payment_mode, pickupLabel(r.pickup_day), r.picked_up && "Picked up"]
      .filter(Boolean)
      .join(" · ");
  const owner = (r: Row) => (isOwner ? r.forms?.members?.name : null);

  return (
    <>
      <AdminHeader who={who} viewOnly={readOnly} />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold">Orders</h1>
          <div className="flex gap-2 text-sm">
            {isOwner && formId && (
              <a href={`/admin/export?form=${formId}`} className="rounded-card border border-line bg-surface px-3 py-1.5">
                Export this form (CSV)
              </a>
            )}
            <a href="/admin/export" className="rounded-card border border-line bg-surface px-3 py-1.5">
              {isOwner ? "Export all (CSV)" : "Export CSV"}
            </a>
          </div>
        </div>

        {readOnly && (
          <p className="rounded-card border border-line bg-surface p-3 text-sm text-muted">
            View only: you can see every member&apos;s orders and export them, but only a member can approve, reject or
            change an order.
          </p>
        )}

        <form action="/admin" className="grid grid-cols-2 gap-2 md:grid-cols-6">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search code or name" className={cn(inputCls, "col-span-2")} />
          {isOwner && (
            <select name="form" defaultValue={formId} className={cn(inputCls, "col-span-2")}>
              <option value="">All forms</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.members?.name ? `${f.members.name} – ` : ""}
                  {f.title}
                </option>
              ))}
            </select>
          )}
          <select name="day" defaultValue={day} className={inputCls}>
            <option value="">Any day</option>
            <option value="1">Day 1</option>
            <option value="2">Day 2</option>
            <option value="0">Either day (undecided)</option>
          </select>
          <select name="mode" defaultValue={mode} className={inputCls}>
            <option value="">Any payment</option>
            {Object.entries(PAYMENT_LABEL)
              .filter(([k]) => k !== "paypal")
              .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select name="picked" defaultValue={picked} className={inputCls}>
            <option value="">Picked up: any</option>
            <option value="no">Not picked up</option>
            <option value="yes">Picked up</option>
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="stale" value="1" defaultChecked={Boolean(stale)} />
            Waiting over {STALE_HOURS}h
          </label>
          <div className="col-span-2 flex gap-2 md:col-span-1">
            <button className="flex-1 rounded-card bg-primary px-3 py-2 text-sm font-semibold text-primary-fg">Apply</button>
            <Link href="/admin" className="rounded-card border border-line px-3 py-2 text-sm">
              Reset
            </Link>
          </div>
        </form>

        <nav className="flex flex-wrap gap-2 text-sm">
          <Link
            href={href(current, { status: "" })}
            className={cn("rounded-full border border-line px-3 py-1", !status ? "bg-primary text-primary-fg" : "bg-surface")}
          >
            All ({base.length})
          </Link>
          {STATUS_ORDER.map((s) => (
            <Link
              key={s}
              href={href(current, { status: s })}
              className={cn("rounded-full border border-line px-3 py-1", status === s ? "bg-primary text-primary-fg" : "bg-surface")}
            >
              {STATUS_LABEL[s]} ({counts[s] ?? 0})
            </Link>
          ))}
        </nav>

        {rows.length >= 1000 && (
          <p className="text-sm text-muted">Showing the newest 1000 orders. Use the filters to narrow down.</p>
        )}
        {shown.length === 0 && (
          <p className="rounded-card border border-line bg-surface p-6 text-center text-muted">No orders match.</p>
        )}

        {/* phone: cards */}
        <ul className="flex flex-col gap-2 md:hidden">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/orders/${r.id}`} className="block rounded-card border border-line bg-surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono font-semibold">{r.order_code}</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1 font-medium">
                  {r.buyer_name}
                  {owner(r) && <span className="font-normal text-muted"> · {owner(r)}</span>}
                </p>
                <p className="line-clamp-2 text-sm text-muted">{summary(r)}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold">{formatRupiah(r.total)}</span>
                  <span className="text-right text-muted">{tags(r)}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {formatDateTime(r.created_at)}
                  {isStale(r) && <span className="text-amber-700"> · waiting over {STALE_HOURS}h</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>

        {/* desktop: table */}
        {shown.length > 0 && (
          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="px-3 py-2 font-medium">Code</th>
                  <th className="px-3 py-2 font-medium">Buyer</th>
                  <th className="px-3 py-2 font-medium">Items</th>
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                  <th className="px-3 py-2 font-medium">Pickup / payment</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Placed</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-label/40">
                    <td className="px-3 py-2 font-mono font-semibold">
                      <Link href={`/admin/orders/${r.id}`} className="underline-offset-2 hover:underline">
                        {r.order_code}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      {r.buyer_name}
                      {owner(r) && <span className="block text-xs text-muted">{owner(r)}</span>}
                    </td>
                    <td className="max-w-xs px-3 py-2 text-muted">
                      <span className="line-clamp-2">{summary(r)}</span>
                    </td>
                    <td className="px-3 py-2 text-right font-medium">{formatRupiah(r.total)}</td>
                    <td className="px-3 py-2 text-muted">{tags(r)}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-3 py-2 text-muted">
                      {formatDateTime(r.created_at)}
                      {isStale(r) && <span className="block text-xs text-amber-700">waiting over {STALE_HOURS}h</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
