import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrderByToken } from "@/lib/order-queries";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/orders";
import { site } from "@/lib/site";
import { pickupLabel } from "@/lib/pickup";
import { PrintButton } from "../print-button";

export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

export default function InvoicePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="py-16 text-center text-muted">Loading invoice...</p>}>
      <InvoiceContent params={params} />
    </Suspense>
  );
}

async function InvoiceContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await getOrderByToken(token);
  if (!data) notFound();
  const { order, member, form } = data;
  const pickup = pickupLabel(order.pickup_day);
  const where = [member.booth_number && `Booth ${member.booth_number}`, member.hall].filter(Boolean).join(", ");

  return (
    <div className="min-h-dvh bg-neutral-100 px-4 py-6 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-2xl justify-end print:hidden">
        <PrintButton />
      </div>

      <article className="mx-auto max-w-2xl bg-white p-6 text-neutral-900 shadow-sm sm:p-10 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-300 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Invoice</h1>
            <p className="text-sm text-neutral-600">
              {site.shortName} ({site.fullName}) &middot; {site.event}
            </p>
            <p className="text-sm text-neutral-600">{member.name}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-neutral-600">Order code</p>
            <p className="font-mono text-lg font-semibold">{order.order_code}</p>
            <p className="text-neutral-600">{formatDateTime(order.created_at)}</p>
          </div>
        </header>

        <section className="grid gap-4 py-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-neutral-600">Billed to</p>
            <p className="font-medium">{order.buyer_name}</p>
            <p>{order.buyer_email}</p>
          </div>
          <div>
            <p className="text-neutral-600">Pickup</p>
            <p className="font-medium">{pickup}</p>
            {where && <p>{where}</p>}
          </div>
        </section>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-neutral-300 text-left text-neutral-600">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Price</th>
              <th className="py-2 text-right font-medium">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.product_id} className="border-b border-neutral-200">
                <td className="py-2 pr-2">{it.name}</td>
                <td className="py-2 text-right">{it.quantity}</td>
                <td className="py-2 text-right">{formatRupiah(it.price)}</td>
                <td className="py-2 text-right">{formatRupiah(it.price * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="pt-3 text-right font-semibold">
                Total
              </td>
              <td className="pt-3 text-right text-base font-bold">{formatRupiah(order.total)}</td>
            </tr>
          </tfoot>
        </table>

        <section className="mt-6 grid gap-1 text-sm">
          <p>
            <span className="text-neutral-600">Payment: </span>
            {PAYMENT_LABEL[order.payment_mode]}
          </p>
          <p>
            <span className="text-neutral-600">Status: </span>
            {STATUS_LABEL[order.status] ?? order.status}
          </p>
          {member.pickup_note && (
            <p>
              <span className="text-neutral-600">Pickup note: </span>
              {member.pickup_note}
            </p>
          )}
        </section>

        <footer className="mt-8 border-t border-neutral-300 pt-4 text-center text-xs text-neutral-600">
          Show this invoice or your order code at the booth. {form.title}
        </footer>
      </article>
    </div>
  );
}
