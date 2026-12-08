import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getAdminContext } from "@/lib/admin/context";
import { buildInitial } from "@/lib/admin/settings";
import { AdminHeader } from "../admin-header";
import { CreateFormButton } from "../create-form-button";
import { MemberTabs } from "../member-tabs";
import { SettingsForm } from "./settings-form";

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading…</p>}>
      <SettingsInner searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsInner({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  await connection();
  const { member: pick } = await searchParams;
  const { supabase, isOwner, member, who } = await getAdminContext();

  let memberId: string | null = member?.id ?? null;
  let members: { id: string; name: string }[] = [];
  if (isOwner) {
    const { data } = await supabase.from("members").select("id, name").order("name");
    members = data ?? [];
    memberId = members.find((m) => m.id === pick)?.id ?? member?.id ?? members[0]?.id ?? null;
  }

  const [m, f] = memberId
    ? await Promise.all([
        supabase
          .from("members")
          .select("id, name, bio, booth_number, hall, pickup_note, social_links, contact_prefs")
          .eq("id", memberId)
          .maybeSingle()
          .then((r) => r.data),
        supabase
          .from("forms")
          .select(
            "id, title, description, is_open, deadline, payment_modes, qris_path, paypal_link, whatsapp_number, social_pay_label, social_pay_link, pickup_days",
          )
          .eq("member_id", memberId)
          .maybeSingle()
          .then((r) => r.data),
      ])
    : [null, null];

  return (
    <>
      <AdminHeader who={who} back={{ href: "/admin", label: "Orders" }} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">Settings{m ? `: ${m.name}` : ""}</h1>
          {memberId && memberId === member?.id && (
            <Link href="/admin/style" className="rounded-card border border-line px-3 py-1.5 text-sm">
              Page style
            </Link>
          )}
        </div>
        <MemberTabs current="settings" memberId={memberId} formId={f?.id} />

        {isOwner && members.length > 1 && (
          <nav className="flex flex-wrap gap-2" aria-label="Choose member">
            {members.map((x) => (
              <Link
                key={x.id}
                href={`/admin/settings?member=${x.id}`}
                aria-current={x.id === memberId ? "page" : undefined}
                className={
                  x.id === memberId
                    ? "rounded-card bg-primary px-3 py-1.5 text-sm text-primary-fg"
                    : "rounded-card border border-line px-3 py-1.5 text-sm"
                }
              >
                {x.name}
              </Link>
            ))}
          </nav>
        )}

        {!memberId || !m ? (
          <p className="text-sm text-muted">
            This account is not linked to a member yet. Ask the owner to set it up.
          </p>
        ) : !f ? (
          <div className="space-y-2">
            <p className="text-sm text-muted">There is no form yet. Create it, then fill in the settings.</p>
            <CreateFormButton memberId={memberId} />
          </div>
        ) : (
          <SettingsForm key={memberId} initial={buildInitial(m, f)} />
        )}
      </main>
    </>
  );
}
