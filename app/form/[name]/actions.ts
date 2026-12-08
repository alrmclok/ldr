"use server";

import { randomInt } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyOrderPlaced } from "@/lib/email/notify";
import { resolveQuestions } from "@/lib/forms/defaults";
import { EMAIL_RE, isFormOpen } from "@/lib/forms/rules";
import type { BuiltinField, PaymentMode } from "@/lib/forms/types";

const payloadSchema = z.object({
  formId: z.string().uuid(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(100),
  paymentMode: z.enum(["qris", "paypal", "whatsapp", "social"]),
  website: z.string().optional(), // honeypot, real people leave it empty
});

export type PlaceOrderResult =
  | { ok: true; token: string; code: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const fail = (error: string, fieldErrors?: Record<string, string>): PlaceOrderResult => ({
  ok: false,
  error,
  fieldErrors,
});

// Order columns that a question can fill. Anything else goes into the answers JSON.
const COLUMN_FIELDS = new Set<string>(["buyer_name", "buyer_email", "buyer_whatsapp", "pickup_day"]);

// Buyers get a calm message; while developing you see the real database error.
const dbFail = (devText: string) =>
  fail(
    process.env.NODE_ENV === "production"
      ? "Something went wrong. Please try again in a moment."
      : devText,
  );

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
function makeOrderCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `LDR-${s}`;
}

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = payloadSchema.safeParse(input);
  if (!parsed.success) return fail("Something is off with your order. Please refresh and try again.");
  const p = parsed.data;
  if (p.website) return fail("Something went wrong. Please try again.");

  const db = createAdminClient();

  const { data: form, error: formError } = await db
    .from("forms")
    .select("id, is_open, deadline, questions, payment_modes, pickup_days")
    .eq("id", p.formId)
    .maybeSingle();
  if (formError) {
    console.error("placeOrder: could not read the form", formError);
    return dbFail(
      `Database error while reading the form: ${formError.message}. ` +
        "Check that SUPABASE_SECRET_KEY in .env.local is the secret (service_role) key, then restart npm run dev.",
    );
  }
  if (!form) return fail("This form could not be found.");
  if (!isFormOpen(form, new Date())) return fail("Sorry, this form is closed.");
  if (!(form.payment_modes as PaymentMode[]).includes(p.paymentMode)) {
    return fail("Please choose how you'll pay.", { payment: "Choose how you'll pay." });
  }

  // ----- questions -----
  const questions = resolveQuestions(form.questions);
  const fieldErrors: Record<string, string> = {};
  const columns: Partial<Record<BuiltinField, string>> = {};
  const extraAnswers: Record<string, { question: string; answer: string | string[] }> = {};

  for (const q of questions) {
    if (q.type === "product_picker") continue;
    const raw = p.answers[q.id];
    const isEmpty = raw === undefined || (Array.isArray(raw) ? raw.length === 0 : raw.trim() === "");

    if (isEmpty) {
      if (q.required) fieldErrors[q.id] = "This is required.";
      continue;
    }

    let value: string | string[];
    if (q.type === "checkboxes") {
      const arr = Array.isArray(raw) ? raw : [raw];
      if (q.options && !arr.every((v) => q.options!.includes(v))) {
        fieldErrors[q.id] = "Please pick from the options.";
        continue;
      }
      value = arr;
    } else {
      const s = (Array.isArray(raw) ? raw[0] : raw).trim();
      if (s.length > (q.type === "paragraph" ? 2000 : 500)) {
        fieldErrors[q.id] = "That is too long.";
        continue;
      }
      if (q.field === "buyer_email" && !EMAIL_RE.test(s)) {
        fieldErrors[q.id] = "Enter a valid email.";
        continue;
      }
      if (q.field === "pickup_day") {
        const days = (form.pickup_days as number[]).map(String);
        // "0" = either day, only offered when the form has more than one pickup day
        const okDay = days.includes(s) || (s === "0" && days.length > 1);
        if (!okDay) {
          fieldErrors[q.id] = "Pick one of the available days.";
          continue;
        }
      } else if (
        (q.type === "dropdown" || q.type === "multiple_choice") &&
        q.options &&
        !q.options.includes(s)
      ) {
        fieldErrors[q.id] = "Please pick from the options.";
        continue;
      }
      if (q.type === "number" && !Number.isFinite(Number(s))) {
        fieldErrors[q.id] = "Enter a number.";
        continue;
      }
      value = s;
    }

    if (q.field && COLUMN_FIELDS.has(q.field)) columns[q.field] = Array.isArray(value) ? value.join(", ") : value;
    else extraAnswers[q.id] = { question: q.title, answer: value };
  }

  if (Object.keys(fieldErrors).length > 0) {
    return fail("Please check the highlighted answers.", fieldErrors);
  }

  // ----- products: price, sold out and max come from the database, never the browser -----
  const qtyById = new Map<string, number>();
  for (const it of p.items) qtyById.set(it.productId, (qtyById.get(it.productId) ?? 0) + it.quantity);

  const { data: products, error: productsError } = await db
    .from("products")
    .select("id, name, price, max_per_order, sold_out")
    .eq("form_id", form.id)
    .in("id", [...qtyById.keys()]);
  if (productsError) {
    console.error("placeOrder: could not read products", productsError);
    return dbFail(`Database error while reading products: ${productsError.message}`);
  }
  if (!products || products.length !== qtyById.size) {
    return fail("Some items are no longer available. Please refresh the page.");
  }

  const items = [];
  let total = 0;
  for (const prod of products) {
    const quantity = qtyById.get(prod.id)!;
    if (prod.sold_out) return fail(`${prod.name} is sold out. Please remove it and try again.`);
    if (prod.max_per_order && quantity > prod.max_per_order) {
      return fail(`You can order at most ${prod.max_per_order} of ${prod.name}.`);
    }
    items.push({ product_id: prod.id, name: prod.name, price: prod.price, quantity });
    total += prod.price * quantity;
  }

  // ----- simple spam brake (also add a Vercel Firewall rate-limit rule for IPs) -----
  const email = columns.buyer_email!.toLowerCase();
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await db
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("form_id", form.id)
    .eq("buyer_email", email)
    .gte("created_at", since);
  if ((count ?? 0) >= 3) {
    return fail("Too many orders from this email just now. Please wait a few minutes.");
  }

  // ----- save -----
  let lastError = "unknown";
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: order, error } = await db
      .from("orders")
      .insert({
        form_id: form.id,
        order_code: makeOrderCode(),
        buyer_name: columns.buyer_name!,
        buyer_email: email,
        buyer_whatsapp: columns.buyer_whatsapp ?? null,
        answers: extraAnswers,
        items,
        total,
        pickup_day: Number(columns.pickup_day),
        payment_mode: p.paymentMode,
        status: "awaiting_payment",
      })
      .select("id, public_token, order_code")
      .single();

    if (!error && order) {
      await db.from("order_events").insert({
        order_id: order.id,
        from_status: null,
        to_status: "awaiting_payment",
      });
      after(() => notifyOrderPlaced(order.id)); // emails go out after the buyer already has the answer
      return { ok: true, token: order.public_token, code: order.order_code };
    }
    lastError = error?.message ?? "unknown";
    if (error?.code !== "23505") break; // only retry on a duplicate order code
  }
  console.error("placeOrder: could not save the order", lastError);
  return dbFail(`Could not save the order: ${lastError}`);
}
