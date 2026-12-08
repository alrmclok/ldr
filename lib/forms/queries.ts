import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PublicForm, PublicMember, PublicProduct } from "./types";

export async function getFormPage(slug: string) {
  const db = createPublicClient();

  const { data: member } = await db
    .from("public_members")
    .select("id, booth_id, name, slug, bio, booth_number, hall")
    .eq("slug", slug)
    .maybeSingle<PublicMember>();
  if (!member) return null;

  const [{ data: booth, error: boothError }, { data: form }, { data: memberStyle }] = await Promise.all([
    db.from("booths").select("style_code").eq("id", member.booth_id).maybeSingle(),
    db
      .from("public_forms")
      .select("id, member_id, title, description, is_open, deadline, questions, payment_modes, pickup_days")
      .eq("member_id", member.id)
      .maybeSingle<PublicForm>(),
    // style columns are not in the public view: read them with the service client (server only)
    createAdminClient().from("members").select("style_code, style_overrides").eq("id", member.id).maybeSingle(),
  ]);
  if (!form) return null;
  // Not fatal (the page falls back to the default style), but never silent.
  if (boothError) console.error("getFormPage: could not read the booth style:", boothError.message);

  const { data: products } = await db
    .from("public_products")
    .select("id, form_id, name, price, photo_path, category, sort, max_per_order, sold_out")
    .eq("form_id", form.id)
    .order("sort")
    .order("name")
    .returns<PublicProduct[]>();

  return {
    member,
    form,
    products: products ?? [],
    styleCode: (booth?.style_code as string | undefined) ?? "default",
    memberStyleCode: (memberStyle?.style_code as string | null | undefined) ?? null,
    styleOverrides: (memberStyle?.style_overrides as unknown) ?? {},
  };
}
