import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBoothStyleCode } from "@/lib/styles/data";
import { buildTheme } from "@/lib/styles/overrides";
import { ThemedShell } from "@/components/themed-shell";
import { readSocialLinks, socialLabel } from "@/lib/social";
import { Avatar } from "@/components/avatar";
import { formatRupiah, productPhotoUrl, safeUrl } from "@/lib/format";

export default function AboutPage({ params }: { params: Promise<{ name: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <AboutInner params={params} />
    </Suspense>
  );
}

async function AboutInner({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const sb = createAdminClient();
  const { data: member } = await sb
    .from("members")
    .select("id, name, slug, bio, avatar_path, find_us, social_links, booth_number, hall, pickup_note, style_code, style_overrides")
    .eq("slug", name.toLowerCase())
    .maybeSingle();
  if (!member) notFound();

  const boothCode = await getBoothStyleCode();
  const theme = buildTheme(boothCode, member.style_code, member.style_overrides);

  const { data: form } = await sb.from("forms").select("id, is_open").eq("member_id", member.id).maybeSingle();
  const { data: products } = form
    ? await sb
        .from("products")
        .select("id, name, price, photo_path")
        .eq("form_id", form.id)
        .eq("sold_out", false)
        .order("sort")
        .limit(6)
    : { data: [] };

  const socials = readSocialLinks(member.social_links)
    .map((l) => ({ l, href: safeUrl(l.url) }))
    .filter((x) => !!x.href);
  const where = [member.hall, member.booth_number].filter(Boolean).join(" · ");
  const findUs = ((member.find_us as string | null) ?? "").trim() || where;

  return (
    <ThemedShell theme={theme}>
      <main className="mx-auto max-w-xl px-4 py-8">
        <Link href="/" className="text-sm text-muted underline">All members</Link>

        <section className="mt-4 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center gap-4">
            <Avatar name={member.name} path={member.avatar_path} className="h-20 w-20 text-3xl" />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold">{member.name}</h1>
              {findUs && <p className="mt-1 text-sm text-muted">Find us at {findUs}</p>}
            </div>
          </div>
          {member.bio && <p className="mt-3 whitespace-pre-line text-sm">{member.bio}</p>}
          {member.pickup_note && <p className="mt-3 text-sm text-muted">{member.pickup_note}</p>}

          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {socials.map(({ l, href }, i) => (
                <li key={i}>
                  <a
                    href={href ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-card bg-label px-3 py-1 text-sm text-label-fg"
                  >
                    {socialLabel(l)}
                  </a>
                </li>
              ))}
            </ul>
          )}

          {form?.is_open && (
            <Link
              href={`/form/${member.slug}`}
              className="mt-5 inline-block rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg"
            >
              Pre-order from {member.name}
            </Link>
          )}
        </section>

        {products && products.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-medium">Highlights</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {products.map((p) => {
                const photo = productPhotoUrl(p.photo_path);
                return (
                  <li key={p.id} className="overflow-hidden rounded-card border border-line bg-surface">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt={p.name} className="aspect-square w-full object-cover" />
                    ) : (
                      <div className="aspect-square w-full bg-label" />
                    )}
                    <div className="p-2">
                      <p className="line-clamp-2 text-sm font-medium">{p.name}</p>
                      <p className="text-sm text-muted">{formatRupiah(p.price)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </ThemedShell>
  );
}
