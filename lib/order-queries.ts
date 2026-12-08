import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderItem } from "@/lib/orders";

export type OrderData = {
  order: {
    id: string;
    form_id: string;
    order_code: string;
    buyer_name: string;
    buyer_email: string;
    items: OrderItem[];
    total: number;
    status: string;
    payment_mode: "qris" | "paypal" | "whatsapp" | "social";
    pickup_day: number;
    created_at: string;
  };
  form: {
    title: string;
    member_id: string;
    qris_path: string | null;
    paypal_link: string | null;
    whatsapp_number: string | null;
    social_pay_label: string | null;
    social_pay_link: string | null;
  };
  member: {
    name: string;
    booth_id: string;
    booth_number: string | null;
    hall: string | null;
    pickup_note: string;
    social_links: unknown;
    style_code: string | null;
    style_overrides: unknown;
  };
  booth: { name: string; style_code: string };
  events: { to_status: string; note_for_buyer: string | null; created_at: string }[];
  proofCount: number;
};

// Looks an order up by its secret token (never by id). Server only.
export async function getOrderByToken(token: string): Promise<OrderData | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const db = createAdminClient();

  const { data: order, error } = await db
    .from("orders")
    .select("id, form_id, order_code, buyer_name, buyer_email, items, total, status, payment_mode, pickup_day, created_at")
    .eq("public_token", token)
    .maybeSingle();
  if (error) throw new Error(`Could not read the order: ${error.message}`);
  if (!order) return null;

  const [formRes, eventsRes, proofsRes] = await Promise.all([
    db
      .from("forms")
      .select("title, member_id, qris_path, paypal_link, whatsapp_number, social_pay_label, social_pay_link")
      .eq("id", order.form_id)
      .single(),
    db
      .from("order_events")
      .select("to_status, note_for_buyer, created_at")
      .eq("order_id", order.id)
      .order("created_at"),
    db.from("payment_proofs").select("id", { count: "exact", head: true }).eq("order_id", order.id),
  ]);
  if (formRes.error || !formRes.data) {
    throw new Error(`Could not read the form: ${formRes.error?.message}`);
  }
  const form = formRes.data;

  const { data: member, error: memberError } = await db
    .from("members")
    .select("name, booth_id, booth_number, hall, pickup_note, social_links, style_code, style_overrides")
    .eq("id", form.member_id)
    .single();
  if (memberError || !member) throw new Error(`Could not read the member: ${memberError?.message}`);

  const { data: booth } = await db
    .from("booths")
    .select("name, style_code")
    .eq("id", member.booth_id)
    .single();

  return {
    order,
    form,
    member,
    booth: booth ?? { name: "LDR", style_code: "default" },
    events: eventsRes.data ?? [],
    proofCount: proofsRes.count ?? 0,
  };
}
