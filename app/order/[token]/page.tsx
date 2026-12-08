import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrderByToken } from "@/lib/order-queries";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/orders";
import { site } from "@/lib/site";
import { pickupLabel, pickupNote, pickupSentence } from "@/lib/pickup";
import { buildTheme } from "@/lib/styles/overrides";
import { ThemedShell } from "@/components/themed-shell";
import { orderMessage, waLink } from "@/lib/whatsapp";
import { CopyButton } from "./copy-button";
import { Card, PaymentCard } from "./payment-card";
import { ProofForm } from "./proof-form";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="themed min-h-dvh">
          <p className="py-16 text-center text-muted">Loading your order...</p>
        </div>
      }
    >
      <OrderContent params={params} />
    </Suspense>
  );
}

async function OrderContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await getOrderByToken(token);
  if (!data) notFound();

  const { order, form, member, events, proofCount } = data;
  const pickup = pickupLabel(order.pickup_day);
  const inApp = order.payment_mode === "qris" || order.payment_mode === "paypal";
  const awaiting = order.status === "awaiting_payment";
  const canAddProof = inApp && order.status === "pending_review";
  const lastNote = [...events].reverse().find((e) => e.to_status === order.status && e.note_for_buyer)
    ?.note_for_buyer;

  const waText = orderMessage({
    memberName: member.name,
    code: order.order_code,
    total: order.total,
    items: order.items,
    buyerName: order.buyer_name,
    intro: "Here are the details of my pre-order.",
  });

  let banner: { title: string; body: string } | null = null;
  switch (order.status) {
    case "awaiting_payment":
      banner = {
        title: "Next step: pay for your order",
        body: inApp
          ? "Pay below, then send your payment proof."
          : "Follow the payment steps below. Your order is saved and not paid yet.",
      };
      break;
    case "pending_review":
      banner = { title: "Thank you!", body: `${member.name} will check your payment soon.` };
      break;
    case "approved":
      banner = {
        title: "Your order is approved",
        body: `Pick it up at ${[member.booth_number && `booth ${member.booth_number}`, member.hall].filter(Boolean).join(", ")} ${pickupSentence(order.pickup_day)}.${pickupNote(order.pickup_day)}`,
      };
      break;
    case "rejected":
      banner = { title: "Your order was declined", body: "See the note below, or contact the booth." };
      break;
    case "cancelled":
      banner = { title: "Your order was cancelled", body: "See the note below, or contact the booth." };
      break;
  }

  return (
    <ThemedShell theme={buildTheme(data.booth.style_code, member.style_code, member.style_overrides)}>
      <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-6">
        <p className="text-sm text-muted">
          <Link href="/" className="inline-block py-1 font-medium text-primary hover:underline">
            &larr; {site.shortName}
          </Link>{" "}
          &middot; {member.name}
        </p>

        <Card>
          <div className="text-center">
            <p className="text-sm text-muted">Order code</p>
            <p className="font-mono text-2xl font-semibold tracking-wider">{order.order_code}</p>
            <p className="mt-2 inline-block rounded-full bg-label px-3 py-1 text-sm font-medium text-label-fg">
              {STATUS_LABEL[order.status] ?? order.status}
            </p>
          </div>
          {banner && (
            <div className="mt-4 border-t border-line pt-3 text-center">
              <p className="font-medium">{banner.title}</p>
              <p className="text-sm text-muted">{banner.body}</p>
              {lastNote && (
                <p className="mt-2 rounded-card bg-label px-3 py-2 text-sm text-label-fg">
                  Note from {member.name}: {lastNote}
                </p>
              )}
            </div>
          )}
        </Card>

        {awaiting && <PaymentCard token={token} data={data} />}

        {canAddProof && (
          <Card>
            <details>
              <summary className="cursor-pointer font-medium">
                Sent the wrong picture? Send another proof
              </summary>
              <ProofForm token={token} total={order.total} />
            </details>
          </Card>
        )}

        <Card title="Your order">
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
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Pickup</dt>
            <dd>{pickup}</dd>
            {(member.booth_number || member.hall) && (
              <>
                <dt className="text-muted">Where</dt>
                <dd>{[member.booth_number && `Booth ${member.booth_number}`, member.hall].filter(Boolean).join(", ")}</dd>
              </>
            )}
            <dt className="text-muted">Payment</dt>
            <dd>{PAYMENT_LABEL[order.payment_mode]}</dd>
            <dt className="text-muted">Placed</dt>
            <dd>{formatDateTime(order.created_at)}</dd>
            {proofCount > 0 && (
              <>
                <dt className="text-muted">Proofs sent</dt>
                <dd>{proofCount}</dd>
              </>
            )}
          </dl>
          {member.pickup_note && (
            <p className="mt-3 rounded-card bg-label px-3 py-2 text-sm text-label-fg">{member.pickup_note}</p>
          )}
        </Card>

        <Card title="Progress">
          <ol className="flex flex-col gap-2 text-sm">
            {events.map((e, i) => (
              <li key={`${e.created_at}-${i}`}>
                <p className="font-medium">
                  {i === 0 ? "Order placed" : (STATUS_LABEL[e.to_status] ?? e.to_status)}
                </p>
                <p className="text-muted">{formatDateTime(e.created_at)}</p>
                {e.note_for_buyer && <p className="mt-0.5">Note: {e.note_for_buyer}</p>}
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <div className="flex flex-col gap-2">
            <Link
              href={`/order/${token}/invoice`}
              target="_blank"
              className="w-full rounded-card bg-primary py-3 text-center font-semibold text-primary-fg"
            >
              Open invoice
            </Link>
            <CopyButton useCurrentUrl label="Copy link to this page" className="w-full py-2.5" />
            {form.whatsapp_number && order.payment_mode !== "whatsapp" && (
              <a
                href={waLink(form.whatsapp_number, waText)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-card border border-line py-2.5 text-center text-sm font-medium"
              >
                Send my order details to {member.name} on WhatsApp
              </a>
            )}
          </div>
          <p className="mt-3 text-center text-sm text-muted">
            Keep this page&apos;s link. It is the only way to check your order and pay later if you close this tab.
            {form.whatsapp_number && order.payment_mode !== "whatsapp" && (
              <> Opening WhatsApp shares your number with {member.name}.</>
            )}
          </p>
        </Card>
      </main>
    </ThemedShell>
  );
}
