import type { CSSProperties } from "react";
import { z } from "zod";
import { getStyle, styleVars } from "./index";
import type { Style, StyleTokens } from "./types";

// Only checked values are ever stored: hex colours, a radius choice, an image path.
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const COLOR_KEYS = [
  "primary", "primaryFg", "bg", "surface", "fg", "muted", "border", "label", "labelFg",
] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export const COLOR_LABELS: Record<ColorKey, string> = {
  primary: "Buttons",
  primaryFg: "Button text",
  bg: "Page background",
  surface: "Cards",
  fg: "Text",
  muted: "Secondary text",
  border: "Card borders",
  label: "Category bars",
  labelFg: "Category bar text",
};

export const RADIUS_CHOICES = {
  sharp: "0.125rem",
  soft: "0.5rem",
  round: "1rem",
  pill: "1.75rem",
} as const;
export type RadiusChoice = keyof typeof RADIUS_CHOICES;

export const overridesSchema = z.object({
  primary: hex.optional(),
  primaryFg: hex.optional(),
  bg: hex.optional(),
  surface: hex.optional(),
  fg: hex.optional(),
  muted: hex.optional(),
  border: hex.optional(),
  label: hex.optional(),
  labelFg: hex.optional(),
  radius: z.enum(["sharp", "soft", "round", "pill"]).optional(),
  // <member_id>/<file>, validated again on the server against the member id
  bgImage: z.string().regex(/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/).optional(),
  bgOverlay: z.enum(["none", "light", "dark"]).optional(),
  bgOverlayStrength: z.number().int().min(0).max(80).optional(),
});
export type Overrides = z.infer<typeof overridesSchema>;

export function parseOverrides(raw: unknown): Overrides {
  const r = overridesSchema.safeParse(raw ?? {});
  return r.success ? r.data : {};
}

export function bgPublicUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/member-backgrounds/${path}`;
}

export type Theme = {
  style: Style;
  vars: CSSProperties;
  bgUrl: string | null;
  overlay: string | null; // rgba colour laid over the background image
};

// Member style code wins over the booth one; overrides sit on top, token by token.
export function buildTheme(
  boothCode: string | null | undefined,
  memberCode: string | null | undefined,
  raw: unknown,
  bgUrlOverride?: string | null, // used by the live preview (local file)
): Theme {
  const o = parseOverrides(raw);
  const base = getStyle(memberCode?.trim() ? memberCode : boothCode);
  const t: StyleTokens = { ...base.tokens };
  for (const k of COLOR_KEYS) {
    const v = o[k];
    if (v) t[k] = v;
  }
  if (o.radius) t.radius = RADIUS_CHOICES[o.radius];
  const bgUrl = bgUrlOverride !== undefined ? bgUrlOverride : o.bgImage ? bgPublicUrl(o.bgImage) : null;
  if (bgUrl) {
    t.bgPattern = undefined;
    t.bgPatternSize = undefined;
  }
  const style: Style = { ...base, tokens: t };
  let overlay: string | null = null;
  if (bgUrl) {
    const mode = o.bgOverlay ?? "light";
    const a = (o.bgOverlayStrength ?? 30) / 100;
    if (mode === "light") overlay = `rgba(255,255,255,${a})`;
    if (mode === "dark") overlay = `rgba(0,0,0,${a})`;
  }
  return { style, vars: styleVars(style), bgUrl, overlay };
}

// WCAG contrast ratio for #rrggbb colours. Returns null for anything else (rgba etc.).
function lum(h: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(h.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string): number | null {
  const la = lum(a), lb = lum(b);
  if (la === null || lb === null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
