"use server";

import { revalidatePath } from "next/cache";
import { VIEW_ONLY, getEditContext } from "@/lib/admin/context";
import { normalizeQuestions } from "@/lib/admin/questions";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const UUID = /^[0-9a-f-]{36}$/i;

function dbError(e: { message: string; code?: string }) {
  if (e.code === "P0001") return e.message; // readable message raised by the database
  return process.env.NODE_ENV === "development"
    ? e.message
    : "Something went wrong while saving. Please try again.";
}

// A member creates their own form. The owner login is view only and cannot.
export async function createForm(memberId: string): Promise<Result> {
  if (!UUID.test(memberId)) return fail("That member was not found.");
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase, member } = ctx;
  if (member.id !== memberId) return fail("You can only create your own form.");

  const { data: m } = await supabase.from("members").select("id, name").eq("id", memberId).maybeSingle();
  if (!m) return fail("Could not find that member.");

  const { data: existing } = await supabase.from("forms").select("id").eq("member_id", memberId).maybeSingle();
  if (existing) return { ok: true }; // already there, nothing to do

  const { error } = await supabase
    .from("forms")
    .insert({ member_id: memberId, title: `${m.name} pre-order` });
  if (error) {
    return fail(
      process.env.NODE_ENV === "development"
        ? error.message
        : "Could not create the form. Please ask whoever set up your account.",
    );
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveQuestions(formId: string, raw: unknown): Promise<Result> {
  if (!UUID.test(formId)) return fail("That form was not found.");
  const n = normalizeQuestions(raw);
  if (!n.ok) return fail(n.error);

  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data, error } = await supabase
    .from("forms")
    .update({ questions: n.questions })
    .eq("id", formId)
    .select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't change this form.");
  revalidatePath("/", "layout");
  return { ok: true };
}
