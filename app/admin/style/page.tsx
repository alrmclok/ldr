import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { styleList } from "@/lib/styles";
import { parseOverrides } from "@/lib/styles/overrides";
import { StyleForm } from "./style-form";

export default function StylePage() {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
      <StyleInner />
    </Suspense>
  );
}

async function StyleInner() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: member } = await supabase
    .from("members")
    .select("id, name, style_code, style_overrides")
    .eq("user_id", user.id)
    .maybeSingle();
  const { data: booth } = await supabase.from("booths").select("style_code").limit(1).maybeSingle();

  return (
    <main className="mx-auto max-w-2xl p-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Page style</h1>
        <Link href="/admin/settings" className="text-sm text-muted underline">Back to settings</Link>
      </div>
      {member ? (
        <StyleForm
          memberId={member.id}
          boothCode={(booth?.style_code as string | null) ?? null}
          initialCode={(member.style_code as string | null) ?? ""}
          initialOverrides={parseOverrides(member.style_overrides)}
          styles={styleList().map((s) => ({ code: s.code, name: s.name }))}
        />
      ) : (
        <p className="text-sm text-muted">This account has no member profile, so there is no page to style.</p>
      )}
    </main>
  );
}
