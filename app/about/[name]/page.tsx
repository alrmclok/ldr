import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { site } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberAvatarUrl } from "@/lib/avatar";
import { readSocialLinks, socialLabel } from "@/lib/social";
import { formatRupiah, productPhotoUrl, safeUrl } from "@/lib/format";
import { WikiFrame, WikiH2 } from "@/components/wiki";

export default function AboutPage({ params }: { params: Promise<{ name: string }> }) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[#F6F6F6]" />}>
      <AboutInner params={params} />
    </Suspense>
  );
}

async function AboutInner({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const sb = createAdminClient();
  const { data: member } = await sb
    .from("members")
    .select("id, name, slug, bio, avatar_path, find_us, social_links, booth_number, hall, pickup_note")
    .eq("slug", name.toLowerCase())
    .maybeSingle();
  if (!member) notFound();

  const { data: form } = await sb
    .from("forms")
    .select("id, is_open, pickup_days")
    .eq("member_id", member.id)
    .maybeSingle();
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
  const where = [member.hall, member.booth_number].filter(Boolean).join(" / ");
  const findUs = ((member.find_us as string | null) ?? "").trim() || where;
  const avatar = memberAvatarUrl(member.avatar_path);
  const open = !!form?.is_open;
  const days = ((form?.pickup_days as number[] | null) ?? []).filter((d) => d === 1 || d === 2);
  const daysLabel = days.length === 2 ? "Day 1 and Day 2" : days.length === 1 ? `Day ${days[0]} only` : null;
  const list = products ?? [];

  const sixseven = true;
  const sixseven1 = "sixseven";

  const sections = [
    list.length > 0 && { id: "merch", label: "Merchandise" },
    sixseven == true && { id: "sixseven", label: "Six Seven" },
    member.pickup_note && { id: "pickup", label: "Pickup" },
    socials.length > 0 && { id: "links", label: "External links" },
  ].filter(Boolean) as { id: string; label: string }[];

  const preorder = (
    <Link
      href={`/form/${member.slug}`}
      className="inline-block border border-[#0645AD] bg-[#0645AD] px-3 py-1 text-xs font-bold text-white"
    >
      Pre-order →
    </Link>
  );

  return (
    <WikiFrame
      right={
        open ? (
          <>
            <span className="font-bold text-[#202122]">Read</span>
            <Link href={`/form/${member.slug}`}>Edit source</Link>
          </>
        ) : undefined
      }
    >
      <header>
        <h1 className="border-b border-[#A2A9B1] pb-1 font-serif text-3xl font-normal tracking-tight text-black sm:text-4xl">
          {member.name}
        </h1>
        <p className="mt-1 text-xs text-[#54595D]">
          From {site.event}pedia, the sumthing sumthing pre-order encyclopedia
        </p>

        {/* Ambox */}
        <div
          className={`mt-4 flex items-start gap-3 border border-[#A2A9B1] border-l-[10px] bg-[#F8F9FA] p-3 text-xs leading-relaxed ${
            open ? "border-l-[#F28500]" : "border-l-[#A2A9B1]"
          }`}
        >
          <span
            className={`mt-0.5 shrink-0 font-serif text-xl font-bold ${open ? "text-[#F28500]" : "text-[#54595D]"}`}
            aria-hidden
          >
            !
          </span>
          <div className="min-w-0 flex-1">
            {open ? (
              <>
                <p className="font-bold">
                  This creator is accepting pre-orders.
                </p>
                <p className="mt-0.5 text-[#54595D]">
                  Please help improve this article by ordering merch before it
                  sells out.
                </p>
                <div className="mt-2">{preorder}</div>
              </>
            ) : (
              <>
                <p className="font-bold">
                  The pre-order form for this creator is closed.
                </p>
                <p className="mt-0.5 text-[#54595D]">
                  You can still find them at the booth.{" "}
                  <span className="text-[11px] text-[#0645AD]">
                    [citation needed]
                  </span>
                </p>
              </>
            )}
          </div>
        </div>

        {/* Lead + infobox */}
        <div className="mt-5 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1 text-sm leading-relaxed">
            {member.bio ? (
              <p className="whitespace-pre-line">
                <strong>{member.name}</strong> {member.bio}
              </p>
            ) : (
              <p className="italic text-[#54595D]">
                No bio provided. <span className="text-[#0645AD]">[who?]</span>
              </p>
            )}

            {sections.length > 0 && (
              <div className="mt-4 inline-block border border-[#A2A9B1] bg-[#F8F9FA] px-3.5 py-2.5 text-xs">
                <div className="text-center font-bold">Contents</div>
                <ol className="mt-1.5 space-y-1 text-[#0645AD]">
                  {sections.map((s, i) => (
                    <li key={s.id}>
                      <span className="text-[#202122]">{i + 1}</span>{" "}
                      <a href={`#${s.id}`} className="underline">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <aside className="w-full shrink-0 border border-[#A2A9B1] bg-[#F8F9FA] p-2 text-xs sm:w-64">
            <div className="bg-[#CCCCFF] px-2 py-1 text-center font-bold leading-snug">
              {member.name}
            </div>
            <div className="mt-1.5 border border-[#C8CCD1] bg-white p-1">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatar}
                  alt={member.name}
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center bg-[#EAECF0] p-4 text-center">
                  <span className="font-mono text-xs text-[#54595D]">
                    [Image: {member.slug}.jpg missing]
                  </span>
                </div>
              )}
            </div>
            <table className="mt-1.5 w-full text-left">
              <tbody>
                {findUs && (
                  <tr className="border-b border-[#EAECF0]">
                    <th className="whitespace-nowrap py-1 pr-3 align-top font-bold text-[#202122]">
                      Found at
                    </th>
                    <td className="py-1">{findUs}</td>
                  </tr>
                )}
                <tr className="border-b border-[#EAECF0]">
                  <th className="whitespace-nowrap py-1 pr-3 align-top font-bold text-[#202122]">
                    Pre-order
                  </th>
                  <td
                    className={`py-1 font-bold ${open ? "text-[#008000]" : "text-[#BA0000]"}`}
                  >
                    {open ? "Open" : form ? "Closed" : "None"}
                  </td>
                </tr>
                {daysLabel && (
                  <tr>
                    <th className="whitespace-nowrap py-1 pr-3 align-top font-bold text-[#202122]">
                      Pickup
                    </th>
                    <td className="py-1">{daysLabel}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </aside>
        </div>
      </header>

      {list.length > 0 && (
        <section className="mt-8">
          <WikiH2 id="merch">Merchandise</WikiH2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {list.map((p, i) => {
              const photo = productPhotoUrl(p.photo_path);
              return (
                <figure
                  key={p.id}
                  className="border border-[#C8CCD1] bg-[#F8F9FA] p-1.5"
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo}
                      alt={p.name}
                      className="aspect-square w-full border border-[#C8CCD1] object-cover"
                    />
                  ) : (
                    <div className="aspect-square w-full border border-[#C8CCD1] bg-[#EAECF0]" />
                  )}
                  <figcaption className="mt-1.5 text-[11px] leading-tight text-[#202122]">
                    Fig. {i + 1}: {p.name}{" "}
                    <span className="text-[#54595D]">
                      ({formatRupiah(p.price)})
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
          {open && <div className="mt-4">{preorder}</div>}
        </section>
      )}

      {sixseven && (
        <section className="mt-8">
          <WikiH2 id="sixseven">Six Seven</WikiH2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <p className="mt-1 text-xs text-[#54595D] sm:col-span-2">
              six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven six seven
            </p>
            <div className="border border-[#C8CCD1] bg-white p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://media.tenor.com/r8cw0nRniRoAAAAi/golub67.gif"
                alt={member.name}
                className="aspect-square w-full object-stretch"
              />
            </div>
          </div>
        </section>
      )}

      {member.pickup_note && (
        <section className="mt-8">
          <WikiH2 id="pickup">Pickup</WikiH2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
            {member.pickup_note}
          </p>
        </section>
      )}

      {socials.length > 0 && (
        <section className="mt-8">
          <WikiH2 id="links">External links</WikiH2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {socials.map(({ l, href }, i) => (
              <li key={i}>
                <a
                  href={href ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0645AD] underline"
                >
                  {socialLabel(l)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 border-t border-[#A2A9B1] pt-4 text-xs text-[#54595D]">
        <div className="border border-[#A2A9B1] bg-[#F8F9FA] px-3 py-2 text-[11px]">
          Categories:{" "}
          <span className="text-[#0645AD]">
            <a
              href="https://comifuro.net"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              {site.event}
            </a>{" "}
            | Pre-orders | {member.name}
          </span>
        </div>
        <p className="mt-3">
          <Link href="/" className="text-[#0645AD] underline">
            &larr; Back to the main page
          </Link>
        </p>
      </footer>
    </WikiFrame>
  );
}
