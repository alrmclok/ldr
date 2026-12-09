"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VIEW_ONLY } from "@/lib/admin/context";
import { notifyStatusChanged } from "@/lib/email/notify";
import { ACTION_LABEL, type StatusTarget } from "@/lib/admin/constants";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGETS = Object.keys(ACTION_LABEL) as StatusTarget[];

const dbMsg = (m: string) =>
  process.env.NODE_ENV === "production" ? "Something went wrong. Please try again." : `Database error: ${m}`;

// Everything below runs as the logged-in member, so the row rules in the database
// decide whether this order is theirs. Not theirs = it simply is not found.
async function start(orderId: string) {
  if (!UUID.test(orderId)) return { ok: false, error: "This order could not be found." } as const;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please log in again." } as const;
  // Only a member changes orders. An owner-only login is view only.
  const { data: me } = await supabase.from("members").select("id").eq("user_id", user.id).maybeSingle();
  if (!me) return { ok: false, error: VIEW_ONLY } as const;
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, picked_up, forms(member_id)")
    .eq("id", orderId)
    .maybeSingle();
  if (error) {
    console.error("admin action: could not read the order", error);
    return { ok: false, error: dbMsg(error.message) } as const;
  }
  if (!order) return { ok: false, error: "This order could not be found." } as const;
  const formMember = (order as unknown as { forms: { member_id: string } | null }).forms?.member_id;
  if (formMember !== me.id) return { ok: false, error: VIEW_ONLY } as const;
  return { ok: true, supabase, user, order } as const;
}

function refresh(orderId: string) {
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
}

export async function changeStatus(orderId: string, to: string, note: string): Promise<Result> {
  if (!TARGETS.includes(to as StatusTarget)) return fail("Unknown action.");
  const ctx = await start(orderId);
  if (!ctx.ok) return fail(ctx.error);
  const { supabase, user, order } = ctx;
  if (order.status === to) return fail("This order already has that status.");

  const buyerNote = note.trim().slice(0, 300);

  // The extra .eq("status", ...) stops two people changing the same order at once.
  const { data: moved, error } = await supabase
    .from("orders")
    .update({ status: to })
    .eq("id", orderId)
    .eq("status", order.status)
    .select("id");
  if (error) {
    console.error("changeStatus: update failed", error);
    return fail(dbMsg(error.message));
  }
  if (!moved || moved.length === 0) return fail("This order was just changed. Refresh and try again.");

  const { error: eventError } = await supabase.from("order_events").insert({
    order_id: orderId,
    from_status: order.status,
    to_status: to,
    note_for_buyer: buyerNote || null,
    actor_id: user.id,
  });
  if (eventError) {
    console.error("changeStatus: could not log the event, undoing", eventError);
    await supabase.from("orders").update({ status: order.status }).eq("id", orderId);
    return fail(dbMsg(eventError.message));
  }

  after(() => notifyStatusChanged(orderId, to, buyerNote));
  refresh(orderId);
  return { ok: true };
}

export async function setPickedUp(orderId: string, value: boolean): Promise<Result> {
  const ctx = await start(orderId);
  if (!ctx.ok) return fail(ctx.error);
  const { supabase, order } = ctx;
  if (value && order.status !== "approved") return fail("Only approved orders can be marked as picked up.");

  const { data, error } = await supabase.from("orders").update({ picked_up: value }).eq("id", orderId).select("id");
  if (error) {
    console.error("setPickedUp failed", error);
    return fail(dbMsg(error.message));
  }
  if (!data?.length) return fail(VIEW_ONLY); // no row changed: the row rules said no
  refresh(orderId);
  return { ok: true };
}

export async function saveInternalNote(orderId: string, note: string): Promise<Result> {
  const ctx = await start(orderId);
  if (!ctx.ok) return fail(ctx.error);
  const { data, error } = await ctx.supabase
    .from("orders")
    .update({ internal_note: note.trim().slice(0, 1000) })
    .eq("id", orderId)
    .select("id");
  if (error) {
    console.error("saveInternalNote failed", error);
    return fail(dbMsg(error.message));
  }
  if (!data?.length) return fail(VIEW_ONLY); // no row changed: the row rules said no
  refresh(orderId);
  return { ok: true };
}