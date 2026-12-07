import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormPage } from "@/lib/forms/queries";
import { createClient } from "@/lib/supabase/server";
import { isFormOpen } from "@/lib/forms/rules";
import { getStyle, styleVars } from "@/lib/styles";
import { site } from "@/lib/site";
import { OrderForm } from "./order-form";

type Props = {
  params: Promise<{ name: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function FormPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Shell><p className="py-10 text-center text-muted">Loading the menu...</p></Shell>}>
      <FormContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function Shell({ children, styleCode }: { children: React.ReactNode; styleCode?: string }) {
  return (
    <div className="themed min-h-dvh" style={styleVars(getStyle(styleCode))}>
      <main className="mx-auto max-w-lg px-4 pb-32 pt-6">{children}</main>
    </div>
  );
}

async function FormContent({ params, searchParams }: Props) {
  const { name } = await params;
  const { style: styleParam, preview: previewParam } = await searchParams;
  const data = await getFormPage(name.toLowerCase());
  if (!data) notFound();

  const { member, form, products, styleCode } = data;
  // ?preview=1 only works for a logged-in member (or the owner) of this form; nothing is saved
  const preview = previewParam === "1" && (await canPreview(member.id));
  const open = isFormOpen(form, new Date());
  // ?style=sage-dots previews a style without touching the database
  const previewStyle = typeof styleParam === "string" ? styleParam : undefined;

  return (
    <Shell styleCode={previewStyle ?? styleCode}>
      {preview && (
        <p role="status" className="mb-4 rounded-card border border-line bg-label px-3 py-2 text-sm text-label-fg">
          Preview mode. Nothing here is saved.{open ? "" : " This form is closed to buyers right now."}
        </p>
      )}

      <header className="mb-5">
        <p className="text-sm text-muted">
          {site.shortName} &middot; {member.name}
        </p>
        <h1 className="text-2xl font-semibold">{form.title}</h1>
        {form.description && <p className="mt-1 whitespace-pre-line text-muted">{form.description}</p>}
      </header>

      {open || preview ? (
        <OrderForm form={form} products={products} preview={preview} />
      ) : (
        <div className="rounded-card border border-line bg-surface p-6 text-center">
          <h2 className="text-lg font-semibold">This form is closed</h2>
          <p className="mt-1 text-muted">
            {member.name} is not taking pre-orders right now. Thank you for stopping by!
          </p>
          <Link href="/" className="mt-4 inline-block text-primary underline">
            Back to {site.shortName}
          </Link>
        </div>
      )}
    </Shell>
  );
}

// Row rules decide: a member can read only their own member row, the owner reads all.
async function canPreview(memberId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from("members").select("id").eq("id", memberId).maybeSingle();
  return Boolean(data);
}
