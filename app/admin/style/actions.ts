"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { overridesSchema } from "@/lib/styles/overrides";

type Res = { ok: true } | { ok: false; error: string };

const inputSchema = z.object({
  styleCode: z.string().trim().max(40),
  overrides: overridesSchema,
});

export async function saveStyle(input: unknown): Promise<Res> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some style values look invalid. Please check them." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please log in again." };

  const { data: member } = await supabase.from("members").select("id").eq("user_id", user.id).maybeSingle();
  if (!member) return { ok: false, error: "No member profile found for this account." };

  const { bgImage } = parsed.data.overrides;
  if (bgImage && !bgImage.startsWith(`${member.id}/`)) {
    return { ok: false, error: "That background image does not belong to you." };
  }

  const { error } = await supabase
    .from("members")
    .update({
      style_code: parsed.data.styleCode || null,
      style_overrides: parsed.data.overrides,
    })
    .eq("id", member.id);
  if (error) {
    const dev = process.env.NODE_ENV !== "production";
    return { ok: false, error: dev ? error.message : "Could not save your style. Please try again." };
  }
  return { ok: true };
}
