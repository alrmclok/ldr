import { z } from "zod";
import { PLATFORM_KEYS, readSocialLinks } from "@/lib/social";

export const MODES = ["qris", "paypal", "whatsapp", "social"] as const;
export type Mode = (typeof MODES)[number];
export const MAX_SOCIAL_LINKS = 8;

const text = (max: number) => z.string().trim().max(max);
const id = z.string().regex(/^[0-9a-f-]{36}$/i);
const contact = z.object({ value: text(200), consent: z.boolean() });

export const settingsSchema = z.object({
  memberId: id,
  formId: id,
  profile: z.object({
    bio: text(1000),
    booth_number: text(30),
    hall: text(30),
    pickup_note: text(500),
    social_links: z
      .array(
        z.object({
          platform: z.enum(PLATFORM_KEYS),
          handle: text(100),
          url: text(300),
          pay: z.boolean(),
        }),
      )
      .max(MAX_SOCIAL_LINKS),
  }),
  contacts: z.object({ email: contact, whatsapp: contact, social: contact }),
  form: z.object({
    title: text(120).min(1, "Give the form a title."),
    description: text(1000),
    is_open: z.boolean(),
    deadline: text(16),
    pickup_days: z.array(z.number().int().min(1).max(2)).min(1, "Pick at least one pickup day."),
    payment_modes: z.array(z.enum(MODES)),
    paypal_link: text(300),
    whatsapp_number: text(30),
  }),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export type SettingsInitial = {
  memberId: string;
  memberName: string;
  formId: string;
  profile: SettingsInput["profile"];
  contacts: SettingsInput["contacts"];
  form: SettingsInput["form"] & { qris_path: string | null };
};

// 08123 -> 628123, digits only (wa.me needs the international format).
// "" stays "", null means the number looks wrong.
export function normalizeWhatsapp(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "62" + d.slice(1);
  return d.length >= 8 && d.length <= 15 ? d : null;
}

// Deadlines are typed in Jakarta time (WIB, UTC+7, no daylight saving).
const WIB_MS = 7 * 3600 * 1000;
export const deadlineToInput = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + WIB_MS).toISOString().slice(0, 16) : "";

// "" -> null (no deadline), invalid -> undefined
export function deadlineFromInput(v: string): string | null | undefined {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}:00+07:00`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

function readContact(prefs: unknown, ...keys: string[]) {
  const o = (prefs && typeof prefs === "object" ? prefs : {}) as Row;
  for (const k of keys) {
    const c = o[k];
    if (c && typeof c === "object") {
      const r = c as Row;
      return { value: str(r.value), consent: r.consent === true };
    }
  }
  return { value: "", consent: false };
}

export function buildInitial(m: Row, f: Row): SettingsInitial {
  const modes = Array.isArray(f.payment_modes)
    ? f.payment_modes.filter((x): x is Mode => (MODES as readonly unknown[]).includes(x))
    : [];
  const days = Array.isArray(f.pickup_days)
    ? f.pickup_days.filter((d): d is number => d === 1 || d === 2)
    : [];
  return {
    memberId: str(m.id),
    memberName: str(m.name),
    formId: str(f.id),
    profile: {
      bio: str(m.bio),
      booth_number: str(m.booth_number),
      hall: str(m.hall),
      pickup_note: str(m.pickup_note),
      social_links: readSocialLinks(m.social_links),
    },
    contacts: {
      email: readContact(m.contact_prefs, "email"),
      whatsapp: readContact(m.contact_prefs, "whatsapp"),
      social: readContact(m.contact_prefs, "social", "other"),
    },
    form: {
      title: str(f.title),
      description: str(f.description),
      is_open: f.is_open === true,
      deadline: deadlineToInput(typeof f.deadline === "string" ? f.deadline : null),
      pickup_days: days,
      payment_modes: modes,
      paypal_link: str(f.paypal_link),
      whatsapp_number: str(f.whatsapp_number),
      qris_path: str(f.qris_path) || null,
    },
  };
}
