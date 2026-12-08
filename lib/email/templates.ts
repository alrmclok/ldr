import { formatDateTime, formatRupiah } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderItem } from "@/lib/orders";
import { site } from "@/lib/site";
import { pickupLabel, pickupNote, pickupSentence } from "@/lib/pickup";

export type MailOrder = {
  id: string;
  order_code: string;
  buyer_name: string;
  buyer_email: string;
  items: OrderItem[];
  total: number;
  pickup_day: number;
  payment_mode: string;
  created_at: string;
};
export type MailCtx = {
  order: MailOrder;
  memberName: string;
  where: string; // "Booth A12, Hall 3" or ""
  statusUrl: string;
  adminUrl: string;
};
export type Mail = { subject: string; html: string; text: string };

// Buyer names, item names and notes are typed by people: always escape them.
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const pickup = (n: number) => pickupLabel(n);

// Images live in /public: email-banner.png (3:1) and email-logo.png (1:1). Emails need absolute URLs.
const assetBase = (process.env.NEXT_PUBLIC_SITE_URL ?? `https://${site.domain}`).replace(/\/+$/, "");
const BANNER_URL = `${assetBase}/email-banner.png`;
const LOGO_URL = `${assetBase}/email-logo.png`;

function layout(heading: string, body: string, button?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#222">
<div style="max-width:520px;margin:0 auto;padding:16px">
<div style="background:#fff;border-radius:12px;overflow:hidden">
<img src="${esc(BANNER_URL)}" width="520" height="173" alt="${esc(site.fullName)}" style="display:block;width:100%;max-width:520px;height:auto;border:0">
<div style="padding:24px">
<p style="margin:0 0 4px;color:#777;font-size:13px">${esc(site.fullName)} &middot; ${esc(site.event)}</p>
<h1 style="margin:0 0 16px;font-size:20px">${esc(heading)}</h1>
${body}
${button ? `<p style="margin:24px 0 0"><a href="${esc(button.url)}" style="display:inline-block;background:#e8647c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">${esc(button.label)}</a></p>` : ""}
</div>
</div>
<p style="text-align:center;margin:16px 0 4px"><img src="${esc(LOGO_URL)}" width="48" height="48" alt="${esc(site.shortName)}" style="border:0;border-radius:10px"></p>
<p style="text-align:center;color:#999;font-size:12px;margin:0">${esc(site.fullName)}</p>
</div></body></html>`;
}

function itemsTable(o: MailOrder) {
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 0">${i.quantity} &times; ${esc(i.name)}</td><td style="padding:4px 0;text-align:right">${esc(formatRupiah(i.price * i.quantity))}</td></tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
<tr><td style="padding:8px 0 0;border-top:1px solid #ddd;font-weight:bold">Total</td><td style="padding:8px 0 0;border-top:1px solid #ddd;text-align:right;font-weight:bold">${esc(formatRupiah(o.total))}</td></tr></table>`;
}

const itemsText = (o: MailOrder) =>
  [...o.items.map((i) => `${i.quantity} x ${i.name}  ${formatRupiah(i.price * i.quantity)}`), `Total: ${formatRupiah(o.total)}`].join("\n");

export function buyerOrderPlaced(c: MailCtx): Mail {
  const o = c.order;
  const body = `<p>Hi ${esc(o.buyer_name)}, thank you for your pre-order from ${esc(c.memberName)}!</p>
<p style="margin:0">Order code</p><p style="margin:0 0 16px;font-family:monospace;font-size:22px;font-weight:bold">${esc(o.order_code)}</p>
${itemsTable(o)}
<p style="font-size:14px">Payment: ${esc(PAYMENT_LABEL[o.payment_mode] ?? o.payment_mode)}<br>Pickup: ${esc(pickup(o.pickup_day))}${c.where ? `<br>Where: ${esc(c.where)}` : ""}</p>
<p style="font-size:14px">Your order is saved but not paid yet. Open your order page to pay or send your payment proof. Keep this email: the link is the only way back to your order.</p>`;
  return {
    subject: `Your order ${o.order_code} at ${site.shortName}`,
    html: layout("Order received", body, { label: "Open my order", url: c.statusUrl }),
    text: `Hi ${o.buyer_name}, thank you for your pre-order from ${c.memberName}!\n\nOrder code: ${o.order_code}\n${itemsText(o)}\n\nPayment: ${PAYMENT_LABEL[o.payment_mode] ?? o.payment_mode}\nPickup: ${pickup(o.pickup_day)}${c.where ? `\nWhere: ${c.where}` : ""}\n\nYour order is not paid yet. Open it to pay or send proof:\n${c.statusUrl}`,
  };
}

export function memberOrderPlaced(c: MailCtx): Mail {
  const o = c.order;
  const body = `<p>${esc(o.buyer_name)} placed a new pre-order.</p>
<p style="margin:0 0 16px;font-family:monospace;font-size:20px;font-weight:bold">${esc(o.order_code)}</p>
${itemsTable(o)}
<p style="font-size:14px">Payment: ${esc(PAYMENT_LABEL[o.payment_mode] ?? o.payment_mode)}<br>Pickup: ${esc(pickup(o.pickup_day))}<br>Placed: ${esc(formatDateTime(o.created_at))}</p>`;
  return {
    subject: `New order ${o.order_code} from ${o.buyer_name}`,
    html: layout("New order", body, { label: "Open in admin", url: c.adminUrl }),
    text: `${o.buyer_name} placed a new pre-order.\n\nOrder code: ${o.order_code}\n${itemsText(o)}\n\nPayment: ${PAYMENT_LABEL[o.payment_mode] ?? o.payment_mode}\nPickup: ${pickup(o.pickup_day)}\n\nOpen in admin: ${c.adminUrl}`,
  };
}

const STATUS_HEADING: Record<string, string> = {
  approved: "Your order is approved",
  rejected: "Your order was declined",
  cancelled: "Your order was cancelled",
};

export function buyerStatusChanged(c: MailCtx, status: string, note: string | null): Mail {
  const o = c.order;
  const label = STATUS_LABEL[status] ?? status;
  const heading = STATUS_HEADING[status] ?? `Your order is now: ${label}`;
  const extra =
    status === "approved"
      ? `<p style="font-size:14px">Pick it up ${esc(pickupSentence(o.pickup_day))}${c.where ? ` at ${esc(c.where)}` : ""}. Show your order code at the booth.${esc(pickupNote(o.pickup_day))}</p>`
      : `<p style="font-size:14px">If you have questions, contact ${esc(c.memberName)}.</p>`;
  const body = `<p>Hi ${esc(o.buyer_name)},</p>
<p>Order <strong style="font-family:monospace">${esc(o.order_code)}</strong> from ${esc(c.memberName)} is now <strong>${esc(label)}</strong>.</p>
${note ? `<p style="background:#f9e3e8;border-radius:8px;padding:12px;font-size:14px">Note from ${esc(c.memberName)}: ${esc(note)}</p>` : ""}
${extra}`;
  return {
    subject: `${heading} (${o.order_code})`,
    html: layout(heading, body, { label: "View my order", url: c.statusUrl }),
    text: `Hi ${o.buyer_name},\n\nOrder ${o.order_code} from ${c.memberName} is now ${label}.${note ? `\n\nNote from ${c.memberName}: ${note}` : ""}\n\nView your order: ${c.statusUrl}`,
  };
}
