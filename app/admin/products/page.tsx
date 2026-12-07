import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getAdminContext } from "@/lib/admin/context";
import type { ProductItem } from "@/lib/admin/products";
import { AdminHeader } from "../admin-header";
import { CreateFormButton } from "../create-form-button";
import { MemberTabs } from "../member-tabs";
import { ProductManager } from "./product-manager";

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading…</p>}>
      <ProductsInner searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductsInner({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  await connection();
  const { member: pick } = await searchParams;
  const { supabase, isOwner, member, who } = await getAdminContext();

  let memberId: string | null = member?.id ?? null;
  let memberName: string = member?.name ?? "";
  let members: { id: string; name: string }[] = [];
  if (isOwner) {
    const { data } = await supabase.from("members").select("id, name").order("name");
    members = data ?? [];
    const chosen = members.find((m) => m.id === pick) ?? members.find((m) => m.id === member?.id) ?? members[0];
    memberId = chosen?.id ?? null;
    memberName = chosen?.name ?? "";
  }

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
        <MemberTabs current="products" memberId={memberId} formId={form?.id} />

        {isOwner && members.length > 1 && (
          <nav className="flex flex-wrap gap-2" aria-label="Choose member">
            {members.map((x) => (
              <Link
                key={x.id}
                href={`/admin/products?member=${x.id}`}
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

        {!memberId ? (
          <p className="text-sm text-muted">
            This account is not linked to a member yet. Ask the owner to set it up.
          </p>
        ) : !form ? (
          <div className="space-y-2">
            <p className="text-sm text-muted">There is no form yet. Create it first, then add products.</p>
            <CreateFormButton memberId={memberId} />
          </div>
        ) : (
          <ProductManager key={form.id} formId={form.id} products={products} />
        )}
      </main>
    </>
  );
}
