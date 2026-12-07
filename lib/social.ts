import { safeUrl } from "@/lib/format";

export const PLATFORM_KEYS = [
  "instagram",
  "x",
  "tiktok",
  "facebook",
  "threads",
  "bluesky",
  "other",
] as const;
export type Platform = (typeof PLATFORM_KEYS)[number];

export const PLATFORM_INFO: Record<Platform, { label: string; base: string }> = {
  instagram: { label: "Instagram", base: "https://instagram.com/" },
  x: { label: "X / Twitter", base: "https://x.com/" },
  tiktok: { label: "TikTok", base: "https://tiktok.com/@" },
  facebook: { label: "Facebook", base: "https://facebook.com/" },
  threads: { label: "Threads", base: "https://threads.net/@" },
  bluesky: { label: "Bluesky", base: "https://bsky.app/profile/" },
  other: { label: "Other", base: "" },
};

// Stored in members.social_links (jsonb array).
// Known platforms: handle is the account name and url is built from it.
// "other": handle is a display name and url is typed by the member.
export type SocialLink = { platform: Platform; handle: string; url: string; pay: boolean };

export const isPlatform = (v: unknown): v is Platform =>
  typeof v === "string" && (PLATFORM_KEYS as readonly string[]).includes(v);

export function socialLabel(l: SocialLink) {
  if (l.platform === "other") return l.handle || "Social media";
  const name = PLATFORM_INFO[l.platform].label;
  return l.handle ? `${name} @${l.handle}` : name;
}

// Tolerant reader: also understands the older {label, url} rows from step 6a.
export function readSocialLinks(v: unknown): SocialLink[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap<SocialLink>((x) => {
    const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const s = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : "");
    const url = s("url") || s("link");
    if (isPlatform(o.platform)) {
      return [{ platform: o.platform, handle: s("handle"), url, pay: o.pay === true }];
    }
    const name = s("label") || s("platform") || s("name");
    if (!name && !url) return [];
    return [{ platform: "other", handle: name, url, pay: false }];
  });
}

// Checks one account typed by a member. Returns the clean handle and link, or null.
export function normalizeAccount(
  platform: Platform,
  handleInput: string,
  urlInput: string,
): { handle: string; url: string } | null {
  const v = handleInput.trim();
  if (platform === "other") {
    const url = safeUrl(urlInput);
    return v && url ? { handle: v, url } : null;
  }
  if (!v) return null;
  // A pasted link is fine too.
  if (/^https?:\/\//i.test(v) || v.includes("/")) {
    const url = safeUrl(v);
    if (!url) return null;
    const seg = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    return { handle: seg.replace(/^@/, ""), url };
  }
  const handle = v.replace(/^@+/, "");
  if (!handle || /[^\w.-]/.test(handle)) return null;
  return { handle, url: PLATFORM_INFO[platform].base + handle };
}
