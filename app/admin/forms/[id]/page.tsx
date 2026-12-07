import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAdminContext } from "@/lib/admin/context";
import { resolveQuestions } from "@/lib/forms/defaults";
import { AdminHeader } from "../../admin-header";
import { MemberTabs } from "../../member-tabs";
import { QuestionEditor } from "./question-editor";

export default function QuestionsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading…</p>}>
      <QuestionsInner params={params} />
    </Suspense>
  );
}

async function QuestionsInner({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, who } = await getAdminContext();

  // Row rules decide: a member only finds their own form, the owner finds all.
  const { data: form } = await supabase
    .from("forms")
    .select("id, member_id, questions, pickup_days")
    .eq("id", id)
    .maybeSingle();
  if (!form) notFound();
  const { data: member } = await supabase
    .from("members")
    .select("name, slug")
    .eq("id", form.member_id)
    .maybeSingle();

  return (
    <>
      <AdminHeader who={who} back={{ href: "/admin", label: "Orders" }} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        <h1 className="text-lg font-semibold">Questions{member ? `: ${member.name}` : ""}</h1>
        <MemberTabs current="questions" memberId={form.member_id} formId={form.id} />
        <QuestionEditor
          key={form.id}
          formId={form.id}
          initial={resolveQuestions(form.questions)}
          pickupDays={(form.pickup_days ?? []) as number[]}
          slug={member?.slug ?? ""}
        />
      </main>
    </>
  );
}
