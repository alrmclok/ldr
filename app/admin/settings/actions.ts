"use server";

import { revalidatePath } from "next/cache";
import { VIEW_ONLY, getEditContext } from "@/lib/admin/context";
import { safeUrl } from "@/lib/format";
import { EMAIL_RE } from "@/lib/forms/rules";
import { PLATFORM_INFO, normalizeAccount, type SocialLink } from "@/lib/social";
import { deadlineFromInput, normalizeWhatsapp, settingsSchema } from "@/lib/admin/settings";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

// P0001 = a readable message raised on purpose by the database (forms_open_check).
function dbError(e: { message: string; code?: string }) {
  if (e.code === "P0001") return e.message;
  return process.env.NODE_ENV === "development"
    ? e.message
    : "Something went wrong while saving. Please try again.";
}

export async function saveSettings(raw: unknown): Promise<Result> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { memberId, formId, profile, contacts, form } = parsed.data;

  if (contacts.email.value && !EMAIL_RE.test(contacts.email.value)) {
    return fail("The email address in contact channels doesn't look right.");
  }
  const contactWa = normalizeWhatsapp(contacts.whatsapp.value);
  if (contactWa === null) return fail("The WhatsApp number in contact channels doesn't look right.");
  const formWa = normalizeWhatsapp(form.whatsapp_number);
  if (formWa === null) return fail("The WhatsApp number for payment doesn't look right.");
  const deadline = deadlineFromInput(form.deadline);
  if (deadline === undefined) return fail("The deadline doesn't look right.");

  let paypal = "";
  if (form.paypal_link) {
    const u = safeUrl(form.paypal_link);
    if (!u) return fail("The PayPal link doesn't look right.");
    paypal = u;
  }
  const links: SocialLink[] = [];
  for (const l of profile.social_links) {
    const empty = l.platform === "other" ? !l.handle && !l.url : !l.handle;
    if (empty) continue;
    const n = normalizeAccount(l.platform, l.handle, l.url);
    if (!n) {
      return fail(
        l.platform === "other"
          ? "Each “Other” account needs a name and a valid link."
          : `The ${PLATFORM_INFO[l.platform].label} account doesn't look right. Type the handle (like yourname) or paste the link.`,
      );
    }
    links.push({ platform: l.platform, handle: n.handle, url: n.url, pay: l.pay });
  }

  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase, member } = ctx;
  if (member.id !== memberId) return fail("You can only change your own settings.");

  // Row rules hide other members' rows, so a miss here also means "not yours".
  const { data: m } = await supabase
    .from("members")
    .select("contact_prefs")
    .eq("id", memberId)
    .maybeSingle();
  if (!m) return fail("Could not find that member.");
  const { data: f } = await supabase
    .from("forms")
    .select("id")
    .eq("id", formId)
    .eq("member_id", memberId)
    .maybeSingle();
  if (!f) return fail("Could not find that form.");

  const old = m.contact_prefs && typeof m.contact_prefs === "object" ? m.contact_prefs : {};
  const pref = (c: { value: string; consent: boolean }, value = c.value) => ({
    value,
    consent: c.consent && value !== "",
  });
  const contact_prefs = {
    ...old,
    email: pref(contacts.email),
    whatsapp: pref(contacts.whatsapp, contactWa),
    social: { value: "", consent: contacts.social.consent }, // consent only, accounts live in social_links
  };

  // Profile first: the open check reads booth number and hall.
  const upM = await supabase
    .from("members")
    .update({
      bio: profile.bio,
      booth_number: profile.booth_number,
      hall: profile.hall,
      pickup_note: profile.pickup_note,
      social_links: links,
      contact_prefs,
    })
    .eq("id", memberId)
    .select("id");
  if (upM.error) return fail(dbError(upM.error));
  if (!upM.data?.length) return fail("You can't change this member.");

  const upF = await supabase
    .from("forms")
    .update({
      title: form.title,
      description: form.description,
      is_open: form.is_open,
      deadline,
      pickup_days: [...new Set(form.pickup_days)].sort(),
      payment_modes: [...new Set(form.payment_modes)],
      paypal_link: paypal,
      whatsapp_number: formWa,
    })
    .eq("id", formId)
    .select("id");
  if (upF.error) {
    return fail(`Your profile was saved, but the form was not. ${dbError(upF.error)}`);
  }
  if (!upF.data?.length) return fail("You can't change this form.");

  revalidatePath("/", "layout");
  return { ok: true };
}

// Called right after the browser uploaded a compressed QRIS image.
export async function saveQrisPath(formId: string, path: string): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/i.test(formId) || !path.startsWith(`${formId}/`) || path.includes("..")) {
    return fail("That file path is not valid.");
  }
  const ctx = await getEditContext();
  if (!ctx.ok) return fail(VIEW_ONLY);
  const { supabase } = ctx;
  const { data, error } = await supabase
    .from("forms")
    .update({ qris_path: path })
    .eq("id", formId)
    .select("id");
  if (error) return fail(dbError(error));
  if (!data?.length) return fail("You can't change this form.");
  revalidatePath("/", "layout");
  return { ok: true };
}
