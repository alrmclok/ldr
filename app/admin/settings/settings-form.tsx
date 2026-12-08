"use client";

import { useState, useTransition } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { SettingsInitial, Mode } from "@/lib/admin/settings";
import { PLATFORM_INFO, PLATFORM_KEYS, socialLabel } from "@/lib/social";
import type { Platform, SocialLink } from "@/lib/social";
import { saveSettings } from "./actions";
import { QrisUpload } from "./qris-upload";
import { ProfileCard } from "./profile-card";

const base = "rounded-card border border-line bg-surface px-3 py-2 text-sm";
const input = `w-full ${base}`;

const MODE_OPTIONS: { key: Mode; label: string }[] = [
  { key: "qris", label: "QRIS (buyer sends proof)" },
  { key: "paypal", label: "PayPal (buyer sends proof)" },
  { key: "whatsapp", label: "Pay via WhatsApp" },
  { key: "social", label: "Pay via social media (DM)" },
];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="text-xs text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function SettingsForm({ initial }: { initial: SettingsInitial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [p, setP] = useState(initial.profile);
  const [c, setC] = useState(initial.contacts);
  const [f, setF] = useState(initial.form);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const has = (m: Mode) => f.payment_modes.includes(m);
  const toggleMode = (m: Mode) =>
    setF({
      ...f,
      payment_modes: has(m) ? f.payment_modes.filter((x) => x !== m) : [...f.payment_modes, m],
    });
  const toggleDay = (d: number) =>
    setF({
      ...f,
      pickup_days: f.pickup_days.includes(d)
        ? f.pickup_days.filter((x) => x !== d)
        : [...f.pickup_days, d].sort(),
    });
  const setLink = (i: number, patch: Partial<SocialLink>) =>
    setP({
      ...p,
      social_links: p.social_links.map((l, j) => (j === i ? { ...l, ...patch } : l)),
    });

  // Accounts buyers will see when social payment is on.
  const payAccounts = p.social_links.filter(
    (l) => l.pay && l.handle.trim() && (l.platform !== "other" || l.url.trim()),
  );

  // Same rules as the database check, shown early so nothing is a surprise.
  const missing: string[] = [];
  if (f.payment_modes.length === 0) missing.push("Pick at least one payment mode.");
  if (has("qris") && !f.qris_path) missing.push("Upload your QRIS image.");
  if (has("paypal") && !f.paypal_link.trim()) missing.push("Add your PayPal link.");
  if (has("whatsapp") && !f.whatsapp_number.trim()) missing.push("Add your WhatsApp number for payment.");
  if (has("social") && payAccounts.length === 0) {
    missing.push("Tick at least one social media account for payment.");
  }
  if (!p.booth_number.trim() || !p.hall.trim()) missing.push("Add your booth number and hall.");

  function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveSettings({
        memberId: initial.memberId,
        formId: initial.formId,
        profile: p,
        contacts: c,
        form: f,
      });
      if (!res.ok) {
        setMsg({ ok: false, text: res.error });
        // The form did not open, so do not leave the switch looking open.
        if (f.is_open && !initial.form.is_open) setF((x) => ({ ...x, is_open: false }));
        return;
      }
      setMsg({ ok: true, text: "Saved." });
      router.refresh();
    });
  }

  const channels = [
    { key: "email", label: "Email", type: "email", placeholder: "you@example.com", hint: "Order notifications are sent here." },
    { key: "whatsapp", label: "WhatsApp", type: "tel", placeholder: "08123456789", hint: "08… is saved as 62…" },
  ] as const;

  return (
    <div className="space-y-4">
    <ProfileCard key={initial.memberId} memberId={initial.memberId} memberName={initial.memberName} />
    <form onSubmit={submit} className="space-y-4">
      <Section title="Booth and profile" note="Booth number and hall show on the invoice.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Booth number">
            <input className={input} value={p.booth_number} maxLength={30}
              onChange={(e) => setP({ ...p, booth_number: e.target.value })} />
          </Field>
          <Field label="Hall">
            <input className={input} value={p.hall} maxLength={30}
              onChange={(e) => setP({ ...p, hall: e.target.value })} />
          </Field>
        </div>
        <Field label="About you" hint="Shown on your about page.">
          <textarea className={input} rows={3} maxLength={1000} value={p.bio}
            onChange={(e) => setP({ ...p, bio: e.target.value })} />
        </Field>
        <Field label="Pickup note" hint="Shown on the invoice, for example who hands over the merch.">
          <textarea className={input} rows={2} maxLength={500} value={p.pickup_note}
            onChange={(e) => setP({ ...p, pickup_note: e.target.value })} />
        </Field>
      </Section>

      <Section
        title="Social media"
        note="Add one or more accounts. Tick the ones buyers can message to pay."
      >
        {p.social_links.map((l, i) => (
          <div key={i} className="space-y-2 rounded-card border border-line p-3">
            <div className="flex gap-2">
              <select
                aria-label="Platform"
                className={`w-36 shrink-0 ${base}`}
                value={l.platform}
                onChange={(e) => setLink(i, { platform: e.target.value as Platform, url: "" })}
              >
                {PLATFORM_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {PLATFORM_INFO[k].label}
                  </option>
                ))}
              </select>
              <input
                aria-label={l.platform === "other" ? "Name" : "Handle or link"}
                className={input}
                maxLength={100}
                placeholder={l.platform === "other" ? "Shop name" : "yourhandle, or paste the link"}
                value={l.handle}
                onChange={(e) => setLink(i, { handle: e.target.value })}
              />
            </div>
            {l.platform === "other" && (
              <input
                aria-label="Link"
                className={input}
                maxLength={300}
                placeholder="example.com/yourpage"
                value={l.url}
                onChange={(e) => setLink(i, { url: e.target.value })}
              />
            )}
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={l.pay}
                  onChange={(e) => setLink(i, { pay: e.target.checked })}
                />
                Buyers can pay / DM me here
              </label>
              <button
                type="button"
                className={base}
                onClick={() => setP({ ...p, social_links: p.social_links.filter((_, j) => j !== i) })}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {p.social_links.length < 8 && (
          <button
            type="button"
            className={base}
            onClick={() =>
              setP({
                ...p,
                social_links: [...p.social_links, { platform: "instagram", handle: "", url: "", pay: false }],
              })
            }
          >
            Add an account
          </button>
        )}
      </Section>

      <Section title="Contact channels" note="Only channels with “Contact me here” ticked are ever used to reach you.">
        {channels.map((ch) => (
          <div key={ch.key} className="space-y-1">
            <Field label={ch.label} hint={ch.hint}>
              <input type={ch.type} className={input} placeholder={ch.placeholder} maxLength={200}
                value={c[ch.key].value}
                onChange={(e) => setC({ ...c, [ch.key]: { ...c[ch.key], value: e.target.value } })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-line accent-current"
 checked={c[ch.key].consent}
                onChange={(e) => setC({ ...c, [ch.key]: { ...c[ch.key], consent: e.target.checked } })} />
              Contact me here
            </label>
          </div>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-line accent-current"
 checked={c.social.consent}
            onChange={(e) => setC({ ...c, social: { ...c.social, consent: e.target.checked } })} />
          OK to contact me on social media (uses the accounts above)
        </label>
      </Section>

      <Section title="Form">
        <Field label="Title">
          <input className={input} value={f.title} maxLength={120}
            onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <Field label="Description" hint="Shown above the questions.">
          <textarea className={input} rows={3} maxLength={1000} value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div className="space-y-1">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-line accent-current"
 checked={f.is_open}
              onChange={(e) => setF({ ...f, is_open: e.target.checked })} />
            Form is open
          </label>
          {missing.length > 0 ? (
            <div className="rounded-card border border-line p-3 text-sm">
              <p className="font-medium">Before the form can open:</p>
              <ul className="list-disc pl-5 text-muted">
                {missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-muted">Payment and booth details are complete.</p>
          )}
        </div>
        <Field label="Deadline (Jakarta time)" hint="Optional. Stops new orders only. You can still approve or reject after it.">
          <div className="flex gap-2">
            <input type="datetime-local" className={input} value={f.deadline}
              onChange={(e) => setF({ ...f, deadline: e.target.value })} />
            {f.deadline && (
              <button type="button" className={base} onClick={() => setF({ ...f, deadline: "" })}>
                Clear
              </button>
            )}
          </div>
        </Field>
        <div className="space-y-1">
          <p className="text-sm font-medium">Pickup days offered</p>
          <div className="flex gap-4 text-sm">
            {[1, 2].map((d) => (
              <label key={d} className="flex items-center gap-2">
                <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-line accent-current"
 checked={f.pickup_days.includes(d)} onChange={() => toggleDay(d)} />
                Day {d}
              </label>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Payment" note="Turn on any mix. If more than one is on, the buyer chooses.">
        <div className="space-y-2">
          {MODE_OPTIONS.map((m) => (
            <label key={m.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-line accent-current"
 checked={has(m.key)} onChange={() => toggleMode(m.key)} />
              {m.label}
            </label>
          ))}
        </div>

        {has("qris") && (
          <div className="space-y-1 border-t border-line pt-3">
            <p className="text-sm font-medium">QRIS</p>
            <QrisUpload
              formId={initial.formId}
              path={f.qris_path}
              onUploaded={(path) => setF((x) => ({ ...x, qris_path: path }))}
            />
          </div>
        )}
        {has("paypal") && (
          <div className="border-t border-line pt-3">
            <Field label="PayPal link" hint="For example paypal.me/yourname. PayPal may not accept rupiah, so check before using it.">
              <input className={input} maxLength={300} value={f.paypal_link}
                onChange={(e) => setF({ ...f, paypal_link: e.target.value })} />
            </Field>
          </div>
        )}
        {has("whatsapp") && (
          <div className="border-t border-line pt-3">
            <Field label="WhatsApp number for payment" hint="08… is saved as 62…">
              <input type="tel" className={input} maxLength={30} value={f.whatsapp_number}
                onChange={(e) => setF({ ...f, whatsapp_number: e.target.value })} />
            </Field>
          </div>
        )}
        {has("social") && (
          <div className="space-y-1 border-t border-line pt-3 text-sm">
            <p className="font-medium">Social media payment</p>
            {payAccounts.length > 0 ? (
              <p className="text-muted">Buyers will see: {payAccounts.map(socialLabel).join(", ")}.</p>
            ) : (
              <p className="text-muted">
                Tick “Buyers can pay / DM me here” on at least one account in the Social media section.
              </p>
            )}
          </div>
        )}
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p role="status" className={`min-w-0 text-sm ${msg && !msg.ok ? "text-red-600" : "text-muted"}`}>
            {msg?.text}
          </p>
          <button
            disabled={pending}
            className="shrink-0 rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>
    </form>
    </div>
  );
}
