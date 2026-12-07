import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormPage } from "@/lib/forms/queries";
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
  const { style: styleParam } = await searchParams;
  const data = await getFormPage(name.toLowerCase());
  if (!data) notFound();

  const { member, form, products, styleCode } = data;
  const open = isFormOpen(form, new Date());
  // ?style=sage-dots previews a style without touching the database
  const previewStyle = typeof styleParam === "string" ? styleParam : undefined;

  return (
    <Shell styleCode={previewStyle ?? styleCode}>
      <header className="mb-5">
        <p className="text-sm text-muted">
          {site.shortName} &middot; {member.name}
        </p>
        <h1 className="text-2xl font-semibold">{form.title}</h1>
        {form.description && <p className="mt-1 whitespace-pre-line text-muted">{form.description}</p>}
      </header>

      {open ? (
        <OrderForm form={form} products={products} />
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
