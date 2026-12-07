import "server-only";
import { site } from "@/lib/site";

export type SendResult = { ok: true; id: string } | { ok: false; error: string };

// Base address for links inside emails. Set NEXT_PUBLIC_SITE_URL (http://localhost:3000 locally).
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || `https://${site.domain}`).replace(/\/$/, "");
}

// Talks to Resend's REST API directly, so there is no new package to install.
export async function sendEmail(m: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string | null;
}): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { ok: false, error: "RESEND_API_KEY or EMAIL_FROM is not set" };

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        ...(m.replyTo ? { reply_to: m.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok) return { ok: false, error: `${res.status} ${body?.message ?? "unknown error"}` };
    return { ok: true, id: String(body?.id ?? "") };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "network error" };
  }
}
