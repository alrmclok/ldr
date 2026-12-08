import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminContext } from "@/lib/admin/context";
import { pickupLabel } from "@/lib/pickup";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderItem } from "@/lib/orders";
import { AdminHeader } from "../../admin-header";
import { StatusBadge } from "../../status-badge";
import { InternalNoteForm, PickedUpToggle, StatusActions } from "./order-controls";
import { connection } from "next/server";

export const metadata: Metadata = { title: "Order", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Order = {
  id: string;
  order_code: string;
  buyer_name: string;
  buyer_email: string;
  buyer_whatsapp: string | null;
  answers: Record<string, { question: string; answer: string | string[] }> | null;
  items: OrderItem[];
  total: number;
  pickup_day: number;
  payment_mode: string;
  status: string;
  picked_up: boolean;
  internal_note: string;
  created_at: string;
  forms: { title: string; members: { name: string; booth_number: string | null; hall: string | null } | null } | null;
};
type Proof = {
  id: string;
  file_path: string;
  sender_name: string | null;
  amount_sent: number | null;
  note: string | null;
  uploaded_at: string;
};
type Event = { id: string; from_status: string | null; to_status: string; note_for_buyer: string | null; created_at: string };

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function waHref(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  return d ? `https://wa.me/${d}` : null;
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Loading...</p>}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { supabase, who } = await getAdminContext();

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, buyer_name, buyer_email, buyer_whatsapp, answers, items, total, pickup_day, payment_mode, status, picked_up, internal_note, created_at, forms(title, members(name, booth_number, hall))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not read the order: ${error.message}`);
  if (!data) notFound();
  const order = data as unknown as Order;

  const [proofsRes, eventsRes] = await Promise.all([
    supabase
      .from("payment_proofs")
      .select("id, file_path, sender_name, amount_sent, note, uploaded_at")
      .eq("order_id", id)
      .order("uploaded_at"),
    supabase
      .from("order_events")
      .select("id, from_status, to_status, note_for_buyer, created_at")
      .eq("order_id", id)
      .order("created_at"),
  ]);
  if (proofsRes.error) throw new Error(`Could not load payment proofs: ${proofsRes.error.message}`);
  if (eventsRes.error) throw new Error(`Could not load order history: ${eventsRes.error.message}`);

  const proofs = (proofsRes.data ?? []) as Proof[];
  const events = (eventsRes.data ?? []) as Event[];

  const urlByPath = new Map<string, string>();
  if (proofs.length > 0) {
    const { data: signed, error: signError } = await supabase.storage
      .from("payment-proofs")
      .createSignedUrls(
        proofs.map((p) => p.file_path),
        3600,
      );
    if (signError) {
      console.error("Failed to sign payment proof URLs:", signError.message);
    }
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urlByPath.set(s.path, s.signedUrl);
    }
  }

  const member = order.forms?.members;
  const inApp = order.payment_mode === "qris" || order.payment_mode === "paypal";
  const wa = order.buyer_whatsapp ? waHref(order.buyer_whatsapp) : null;
  const answers = Object.values(order.answers ?? {});

  return (
    <>
      <AdminHeader who={who} back={{ href: "/admin", label: "Orders" }} />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-5">
        <section className="rounded-card border border-line bg-surface p-4 text-center">
          <p className="font-mono text-2xl font-semibold tracking-wider">{order.order_code}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <StatusBadge status={order.status} />
            <span className="text-sm text-muted">
              {PAYMENT_LABEL[order.payment_mode] ?? order.payment_mode} · {pickupLabel(order.pickup_day)}
              {order.picked_up && " · Picked up"}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {formatDateTime(order.created_at)}
            {member?.name && ` · ${member.name}`}
          </p>
        </section>

        <Card title="Decision">
          <StatusActions orderId={order.id} status={order.status} />
        </Card>

        <Card title="Items">
          <ul className="flex flex-col gap-1.5 text-sm">
            {order.items.map((it) => (
              <li key={it.product_id} className="flex justify-between gap-3">
                <span>
                  {it.quantity} &times; {it.name}
                </span>
                <span className="shrink-0">{formatRupiah(it.price * it.quantity)}</span>
              </li>
            ))}
            <li className="mt-1 flex justify-between border-t border-line pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatRupiah(order.total)}</span>
            </li>
          </ul>
        </Card>

        <Card title="Payment">
          {!inApp && (
            <p className="text-sm text-muted">
              {PAYMENT_LABEL[order.payment_mode]}: there is no proof in the app. Check the payment yourself, then
              note it below, for example &quot;paid via WA, checked on 3 May&quot;.
            </p>
          )}
          {inApp && proofs.length === 0 && (
            <p className="text-sm text-muted">No payment proof yet. The buyer can still send it from their order link.</p>
          )}
          <div className="flex flex-col gap-4">
            {proofs.map((p, i) => {
              const url = urlByPath.get(p.file_path);
              const mismatch = p.amount_sent !== null && p.amount_sent !== order.total;
              return (
                <div key={p.id} className="flex flex-col gap-2 text-sm">
                  <p className="font-medium">
                    Proof {i + 1} of {proofs.length}
                    <span className="font-normal text-muted"> · {formatDateTime(p.uploaded_at)}</span>
                  </p>
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private signed link */}
                      <img src={url} alt={`Payment proof ${i + 1}`} className="max-h-96 w-auto rounded-card border border-line" />
                    </a>
                  ) : (
                    <p className="text-red-700">Could not load this image.</p>
                  )}
                  <p>
                    Amount sent: <strong>{p.amount_sent === null ? "not given" : formatRupiah(p.amount_sent)}</strong>
                    {p.sender_name && <> · from {p.sender_name}</>}
                  </p>
                  {mismatch && (
                    <p className="rounded-card bg-amber-100 px-3 py-2 text-amber-900">
                      Does not match the total ({formatRupiah(order.total)}). Check before approving.
                    </p>
                  )}
                  {p.note && <p className="whitespace-pre-wrap text-muted">Buyer note: {p.note}</p>}
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Buyer">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Name</dt>
            <dd>{order.buyer_name}</dd>
            <dt className="text-muted">Email</dt>
            <dd>
              <a href={`mailto:${order.buyer_email}`} className="underline">
                {order.buyer_email}
              </a>
            </dd>
            {order.buyer_whatsapp && (
              <>
                <dt className="text-muted">WhatsApp</dt>
                <dd>
                  {wa ? (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className="underline">
                      {order.buyer_whatsapp}
                    </a>
                  ) : (
                    order.buyer_whatsapp
                  )}
                </dd>
              </>
            )}
            <dt className="text-muted">Pickup</dt>
            <dd>
              {pickupLabel(order.pickup_day)}
              {order.pickup_day === 0 && <span className="text-muted"> · confirm the day with the buyer</span>}
            </dd>
          </dl>
          {answers.length > 0 && (
            <dl className="mt-4 flex flex-col gap-2 border-t border-line pt-3 text-sm">
              {answers.map((a, i) => (
                <div key={i}>
                  <dt className="text-muted">{a.question}</dt>
                  <dd className="whitespace-pre-wrap">{Array.isArray(a.answer) ? a.answer.join(", ") : a.answer}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card title="Pickup">
          <PickedUpToggle orderId={order.id} picked={order.picked_up} status={order.status} />
        </Card>

        <Card title="Internal note">
          <p className="mb-2 text-sm text-muted">Only you and the owner see this.</p>
          <InternalNoteForm orderId={order.id} initial={order.internal_note} />
        </Card>

        <Card title="History">
          <ol className="flex flex-col gap-2 text-sm">
            {events.map((e, i) => (
              <li key={e.id}>
                <p className="font-medium">
                  {i === 0 && !e.from_status ? "Order placed" : (STATUS_LABEL[e.to_status] ?? e.to_status)}
                </p>
                <p className="text-muted">{formatDateTime(e.created_at)}</p>
                {e.note_for_buyer && <p className="mt-0.5">Note to buyer: {e.note_for_buyer}</p>}
              </li>
            ))}
          </ol>
        </Card>
      </main>
    </>
  );
}
