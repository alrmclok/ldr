import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, siteUrl } from "./send";
import {
  buyerOrderPlaced,
  buyerStatusChanged,
  memberOrderPlaced,
  type Mail,
  type MailCtx,
  type MailOrder,
} from "./templates";

type Prefs = { email?: { value?: unknown; consent?: unknown } } | null;
type Loaded = {
  ctx: MailCtx;
  memberEmail: string | null; // only set when the member consented to email
};

async function load(orderId: string): Promise<Loaded | null> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("orders")
    .select(
      "id, order_code, public_token, buyer_name, buyer_email, items, total, pickup_day, payment_mode, created_at, forms(members(name, booth_number, hall, contact_prefs))",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (error || !data) {
    console.error("email: could not load the order", error);
    return null;
  }
  const row = data as unknown as MailOrder & {
    public_token: string;
    forms: { members: { name: string; booth_number: string | null; hall: string | null; contact_prefs: Prefs } | null } | null;
  };
  const m = row.forms?.members;
  const e = m?.contact_prefs?.email;
  const memberEmail =
    e?.consent === true && typeof e.value === "string" && e.value.includes("@") ? e.value.trim() : null;
  const base = siteUrl();
  return {
    memberEmail,
    ctx: {
      order: row,
      memberName: m?.name ?? "the booth",
      where: [m?.booth_number && `Booth ${m.booth_number}`, m?.hall].filter(Boolean).join(", "),
      statusUrl: `${base}/order/${row.public_token}`,
      adminUrl: `${base}/admin/orders/${row.id}`,
    },
  };
}

// Sends one mail and writes the result to email_log. Never throws.
async function deliver(orderId: string, type: string, to: string, mail: Mail, replyTo?: string | null) {
  const res = await sendEmail({ to, ...mail, replyTo });
  if (!res.ok) console.error(`email ${type} failed:`, res.error);
  await createAdminClient()
    .from("email_log")
    .insert({ order_id: orderId, type, result: res.ok ? `sent ${res.id}` : `failed: ${res.error}`.slice(0, 300) });
}

// Called after checkout. Run it inside after() so the buyer never waits for email.
export async function notifyOrderPlaced(orderId: string) {
  try {
    const l = await load(orderId);
    if (!l) return;
    await deliver(orderId, "order_placed_buyer", l.ctx.order.buyer_email, buyerOrderPlaced(l.ctx), l.memberEmail);
    if (l.memberEmail) {
      await deliver(orderId, "order_placed_member", l.memberEmail, memberOrderPlaced(l.ctx));
    }
  } catch (err) {
    console.error("notifyOrderPlaced failed", err);
  }
}

// Called after approve / reject / cancel.
export async function notifyStatusChanged(orderId: string, status: string, note: string) {
  try {
    const l = await load(orderId);
    if (!l) return;
    await deliver(
      orderId,
      `status_${status}`,
      l.ctx.order.buyer_email,
      buyerStatusChanged(l.ctx, status, note.trim() || null),
      l.memberEmail,
    );
  } catch (err) {
    console.error("notifyStatusChanged failed", err);
  }
}
