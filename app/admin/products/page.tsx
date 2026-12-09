import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminContext } from "@/lib/admin/context";
import type { ProductItem } from "@/lib/admin/products";
import { AdminHeader } from "../admin-header";
import { CreateFormButton } from "../create-form-button";
import { MemberTabs } from "../member-tabs";
import { ProductManager } from "./product-manager";

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading…</p>}>
      <ProductsInner />
    </Suspense>
  );
}

async function ProductsInner() {
  await connection();
  const { supabase, member, readOnly, who } = await getAdminContext();

  // Each member edits only their own products. Owner logins are view only and have no products page.
  const memberId = member?.id ?? null;
  const memberName = member?.name ?? "";

  const form = memberId
    ? (await supabase.from("forms").select("id").eq("member_id", memberId).maybeSingle()).data
    : null;
  const products = form
    ? (((
        await supabase
          .from("products")
          .select("id, name, price, photo_path, category, sort, max_per_order, sold_out")
          .eq("form_id", form.id)
          .order("sort")
          .order("name")
      ).data ?? []) as ProductItem[])
    : [];

  return (
    <>
      <AdminHeader who={who} back={{ href: "/admin", label: "Orders" }} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-4">
        <h1 className="text-lg font-semibold">Products{memberName ? `: ${memberName}` : ""}</h1>

        {readOnly || !memberId ? (
          <p className="text-sm text-muted">
            {readOnly
              ? "This is a view-only account. Products are edited by each member from their own login."
              : "This account is not linked to a member yet. Ask whoever set up your account to link it."}
          </p>
        ) : (
          <>
            <MemberTabs current="products" memberId={memberId} formId={form?.id} />
            {!form ? (
              <div className="space-y-2">
                <p className="text-sm text-muted">There is no form yet. Create it first, then add products.</p>
                <CreateFormButton memberId={memberId} />
              </div>
            ) : (
              <ProductManager key={form.id} formId={form.id} products={products} />
            )}
          </>
        )}
      </main>
    </>
  );
}
