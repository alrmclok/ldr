"use server";

import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_PROOFS_PER_ORDER = 5;

// Check the real file signature, not only what the browser claims.
function sniff(bytes: Uint8Array): { type: string; ext: string } | null {
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: "image/png", ext: "png" };
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return { type: "image/webp", ext: "webp" };
  }
  return null;
}

export async function submitProof(formData: FormData): Promise<Result> {
  const token = String(formData.get("token") ?? "");
  if (!/^[0-9a-f]{64}$/.test(token)) return fail("This order link is not valid.");

  const senderName = String(formData.get("senderName") ?? "").trim().slice(0, 100);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);
  const amountSent = Number(String(formData.get("amountSent") ?? "").replace(/\D/g, ""));
  if (!Number.isInteger(amountSent) || amountSent <= 0 || amountSent > 1_000_000_000) {
    return fail("Enter the amount you sent.");
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Add your payment proof image.");
  if (file.size > MAX_BYTES) return fail("That image is too large. Please choose a smaller one.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return fail("Please upload a JPG, PNG or WebP image.");

  const db = createAdminClient();

  const { data: order, error: orderError } = await db
    .from("orders")
    .select("id, form_id, status, payment_mode")
    .eq("public_token", token)
    .maybeSingle();
  if (orderError) {
    console.error("submitProof: could not read the order", orderError);
    return fail(
      process.env.NODE_ENV === "production"
        ? "Something went wrong. Please try again in a moment."
        : `Database error: ${orderError.message}`,
    );
  }
  if (!order) return fail("This order could not be found.");
  if (order.payment_mode !== "qris" && order.payment_mode !== "paypal") {
    return fail("This order is not paid with a proof upload.");
  }
  if (order.status !== "awaiting_payment" && order.status !== "pending_review") {
    return fail("This order is no longer taking payment proofs.");
  }

  const { count } = await db
    .from("payment_proofs")
    .select("id", { count: "exact", head: true })
    .eq("order_id", order.id);
  if ((count ?? 0) >= MAX_PROOFS_PER_ORDER) {
    return fail("You have already sent several proofs. Please contact the booth instead.");
  }

  // private bucket, path "<form_id>/<order_id>/<random>.<ext>"
  const path = `${order.form_id}/${order.id}/${randomUUID()}.${kind.ext}`;
  const { error: uploadError } = await db.storage
    .from("payment-proofs")
    .upload(path, bytes, { contentType: kind.type, upsert: false });
  if (uploadError) {
    console.error("submitProof: upload failed", uploadError);
    return fail(
      process.env.NODE_ENV === "production"
        ? "We could not upload your image. Please try again."
        : `Upload error: ${uploadError.message}`,
    );
  }

  const { error: insertError } = await db.from("payment_proofs").insert({
    order_id: order.id,
    file_path: path,
    sender_name: senderName || null,
    amount_sent: amountSent,
    note: note || null,
  });
  if (insertError) {
    console.error("submitProof: could not save the proof row", insertError);
    await db.storage.from("payment-proofs").remove([path]); // do not leave orphan files
    return fail(
      process.env.NODE_ENV === "production"
        ? "We could not save your proof. Please try again."
        : `Database error: ${insertError.message}`,
    );
  }

  if (order.status === "awaiting_payment") {
    const { data: moved } = await db
      .from("orders")
      .update({ status: "pending_review" })
      .eq("id", order.id)
      .eq("status", "awaiting_payment")
      .select("id");
    if (moved && moved.length > 0) {
      await db.from("order_events").insert({
        order_id: order.id,
        from_status: "awaiting_payment",
        to_status: "pending_review",
      });
    }
  }

  return { ok: true };
}
