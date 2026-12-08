import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { site } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { productPhotoUrl } from "@/lib/format";
import { memberAvatarUrl } from "@/lib/avatar";
import { daysUntilEvent } from "@/lib/landing";

type FormInfo = { is_open: boolean } | null;
type MemberRow = {
  name: string;
  slug: string;
  bio: string | null;
  avatar_path: string | null;
  booth_number: string | null;
  hall: string | null;
  forms: FormInfo | FormInfo[];
};
type PhotoRow = { id: string; name: string; photo_path: string | null; form_id: string };

function shuffle<T>(a: T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

// A few product photos, one member at a time so nobody dominates the hero.
function pickPhotos(rows: PhotoRow[], n: number): PhotoRow[] {
  const groups = new Map<string, PhotoRow[]>();
  for (const r of shuffle(rows)) groups.set(r.form_id, [...(groups.get(r.form_id) ?? []), r]);
  const lists = shuffle([...groups.values()]);
  const out: PhotoRow[] = [];
  for (let round = 0; out.length < n; round++) {
    let added = false;
    for (const l of lists) {
      if (l[round] && out.length < n) {
        out.push(l[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  return out;
}

export default function Home() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#F6F6F6]" />}>
      <HomeInner />
    </Suspense>
  );
}

async function HomeInner() {
  await connection();
  const sb = createAdminClient();
  const [{ data }, { data: prods }] = await Promise.all([
    sb
      .from("members")
      .select("name, slug, bio, avatar_path, booth_number, hall, forms(is_open)")
      .order("name"),
    sb.from("products").select("id, name, photo_path, form_id").eq("sold_out", false).not("photo_path", "is", null).limit(40),
  ]);
  const members = (data ?? []) as unknown as MemberRow[];
  const photos = pickPhotos((prods ?? []) as PhotoRow[], 4);
  const days = daysUntilEvent(Date.now());

  // Replace these with your own image URLs or local `/public/...` paths.
  const BG_IMAGE_URL = "https://media1.tenor.com/m/0o0VcEgaQNkAAAAC/itrapped.gif";
  const INFOBOX_IMAGE_URL = "https://media1.tenor.com/m/0o0VcEgaQNkAAAAC/itrapped.gif";

  return (
    <div className="relative min-h-screen bg-[#F6F6F6] font-sans text-[#202122]">
      {/* Optional subtle background image across the outer wiki margin */}
      {BG_IMAGE_URL && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center opacity-15"
          style={{ backgroundImage: `url("${BG_IMAGE_URL}")` }}
        />
      )}

      <div className="relative z-10">
        {/* Top Wiki Namespace Tabs */}
        <div className="border-b border-[#A7D7F9] bg-[#F6F6F6]/95 pt-3">
          <div className="mx-auto flex max-w-4xl items-end justify-between px-4 sm:px-8">
            <div className="flex text-xs">
              <span className="-mb-px border border-b-white border-[#A7D7F9] bg-white px-3 py-1.5 font-bold text-[#202122]">
                Article
              </span>
              <a
                href="#members"
                className="border-r border-t border-[#A7D7F9] bg-[#E8F2F8] px-3 py-1.5 text-[#0645AD]"
              >
                Talk ({members.length})
              </a>
            </div>
            <div className="hidden gap-3 pb-1.5 text-xs text-[#0645AD] sm:flex">
              <span className="font-bold text-[#202122]">Read</span>
              <a href="#members">Edit source</a>
              <span>View history</span>
            </div>
          </div>
        </div>

        {/* Main White Wiki Sheet */}
        <div className="mx-auto max-w-4xl border-x border-b border-[#A7D7F9] bg-white px-5 py-6 sm:px-8 sm:py-8">
          {/* Article Title */}
          <header>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#A2A9B1] pb-1">
              <h1 className="font-serif text-3xl font-normal tracking-tight text-black sm:text-4xl">
                {site.fullName}
              </h1>
              <span className="font-mono text-xs text-[#54595D]">
                [edit | edit source]
              </span>
            </div>
            <p className="mt-1 text-xs text-[#54595D]">
              From {site.event}pedia, the sumthing sumthing pre-order encyclopedia
            </p>

            {/* Joke Wiki Ambox / Cleanup Banner */}
            <div className="mt-4 flex items-start gap-3 border border-[#A2A9B1] border-l-[10px] border-l-[#F28500] bg-[#F8F9FA] p-3 text-xs leading-relaxed">
              <span className="mt-0.5 shrink-0 font-serif text-xl font-bold text-[#F28500]" aria-hidden>
                !
              </span>
              <div>
                <p className="font-bold">
                  Warning: Browsing this page may cause your dompet goes kering wow. Pre-order before stock runs out.
                </p>
                <p className="mt-0.5 text-[#54595D]">
                  Please help{" "}
                  <a href="#members" className="text-[#0645AD] underline">
                    improve this catalog
                  </a>{" "}
                  by pre-ordering items before they sell out
                  {days !== null && (
                    <>
                      {" "}
                      (<strong>{days === 0 ? "literally today" : `${days} ${days === 1 ? "day" : "days"} left`}</strong>)
                    </>
                  )}
                  . <span className="text-[11px] text-[#0645AD]">[citation needed]</span>
                </p>
              </div>
            </div>

            {/* Lead Paragraph + Table of Contents */}
            <div className="mt-5 flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 text-sm leading-relaxed">
                <p>
                  <strong>{site.fullName}</strong> (also known as{" "}
                  <em>“{site.fullName}... well, LDR”</em>) is a{" "}
                  <a href="#members" className="text-[#0645AD] underline">
                    pre-order directory
                  </a>{" "}
                  allowing visitors to reserve goods from participating creators and collect them directly at their booth
                  <sup className="text-[10px] text-[#0645AD]">[1]</sup>.
                </p>

                {/* Classic Wiki TOC Box */}
                <div className="mt-4 inline-block border border-[#A2A9B1] bg-[#F8F9FA] px-3.5 py-2.5 text-xs">
                  <div className="text-center font-bold">Contents</div>
                  <ol className="mt-1.5 space-y-1 text-[#0645AD]">
                    {photos.length > 0 && (
                      <li>
                        <span className="text-[#202122]">1</span>{" "}
                        <a href="#gallery" className="underline">
                          Photographic evidence
                        </a>
                      </li>
                    )}
                    <li>
                      <span className="text-[#202122]">{photos.length > 0 ? "2" : "1"}</span>{" "}
                      <a href="#members" className="underline">
                        Creators / Exhibitors ({members.length})
                      </a>
                    </li>
                    <li>
                      <span className="text-[#202122]">{photos.length > 0 ? "3" : "2"}</span>{" "}
                      <a href="#references" className="underline">
                        See also
                      </a>
                    </li>
                  </ol>
                </div>
              </div>

              {/* Mini Summary Infobox on Right */}
              <aside className="w-full shrink-0 border border-[#A2A9B1] bg-[#F8F9FA] p-2 text-xs sm:w-64">
                <div className="bg-[#CCCCFF] px-2 py-1 text-center font-bold leading-snug">
                  Lapak Dompet keRing's Members
                </div>

                {INFOBOX_IMAGE_URL && (
                  <div className="mt-1.5 border border-[#C8CCD1] bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={INFOBOX_IMAGE_URL}
                      alt={site.event}
                      className="h-auto w-full object-contain"
                    />
                    <p className="mt-1 text-center text-[10px] text-[#54595D]">
                      Official evidence specimen
                    </p>
                  </div>
                )}

                <table className="mt-1.5 w-full text-left">
                  <tbody>
                    <tr className="border-b border-[#EAECF0]">
                      <th className="whitespace-nowrap py-1 pr-3 font-bold text-[#202122]">Status</th>
                      <td className="py-1 font-bold text-[#008000]">Active</td>
                    </tr>
                    <tr className="border-b border-[#EAECF0]">
                      <th className="whitespace-nowrap py-1 pr-3 font-bold text-[#202122]">Countdown</th>
                      <td className="py-1 font-mono">
                        {days !== null ? (days === 0 ? "NOW" : `${days}d`) : "TBA"}
                      </td>
                    </tr>
                    <tr>
                      <th className="whitespace-nowrap py-1 pr-3 font-bold text-[#202122]">Exhibitors</th>
                      <td className="py-1">{members.length} listed</td>
                    </tr>
                  </tbody>
                </table>
              </aside>
            </div>
          </header>

          {/* Gallery Section */}
          {photos.length > 0 && (
            <section id="gallery" className="mt-8 scroll-mt-4">
              <h2 className="border-b border-[#A2A9B1] pb-1 font-serif text-xl font-normal">
                Photographic evidence{" "}
                <span className="font-mono text-xs text-[#54595D]">[edit]</span>
              </h2>
              <p className="mt-2 text-xs italic text-[#54595D]">
                Alleged items spotted in the wild. Actual wallet damage may vary.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden>
                {photos.map((p, i) => (
                  <figure key={p.id} className="border border-[#C8CCD1] bg-[#F8F9FA] p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={productPhotoUrl(p.photo_path) ?? ""}
                      alt=""
                      className="aspect-square w-full border border-[#C8CCD1] object-cover"
                    />
                    <figcaption className="mt-1.5 text-[11px] leading-tight text-[#202122]">
                      Fig. {i + 1}: Exhibit {String.fromCharCode(65 + i)}{" "}
                      <span className="text-[#0645AD]">[verify]</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {/* Members / Infobox Cards Grid */}
          <main id="members" className="mt-8 scroll-mt-4">
            <h2 className="border-b border-[#A2A9B1] pb-1 font-serif text-xl font-normal">
              Creators / Exhibitors{" "}
              <span className="font-mono text-xs text-[#54595D]">[edit]</span>
            </h2>
            <p className="mt-2 text-xs text-[#54595D]">
              Main article:{" "}
              <span className="text-[#0645AD] underline">
                List of people that will uhmm i dont know taking your money at {site.event}
              </span>
            </p>

            {members.length === 0 ? (
              <div className="mt-4 border border-[#A2A9B1] bg-[#F8F9FA] p-6 text-center text-sm">
                This section is a <strong>stub</strong>. Pre-orders for {site.event} have not been added yet.
              </div>
            ) : (
              <ul className="mt-4 grid gap-5 sm:grid-cols-2">
                {members.map((m) => {
                  const f = Array.isArray(m.forms) ? m.forms[0] : m.forms;
                  const open = !!f?.is_open;
                  const where = [m.hall, m.booth_number].filter(Boolean).join(" / ");
                  const bannerSrc = memberAvatarUrl(m.avatar_path);

                  return (
                    <li
                      key={m.slug}
                      className="flex flex-col border border-[#A2A9B1] bg-[#F8F9FA] p-2"
                    >
                      {/* Wiki Infobox Header */}
                      <div className="flex items-center justify-between gap-2 bg-[#CCCCFF] px-2.5 py-1 text-xs font-bold">
                        <Link href={`/about/${m.slug}`} className="truncate text-sm text-black">
                          {m.name}
                        </Link>
                        <span className="shrink-0 font-mono text-[11px] font-normal text-[#202122]">
                          {where || "Booth [?]"}
                        </span>
                      </div>

                      {/* 4:3 Banner Image */}
                      <Link href={`/about/${m.slug}`} className="mt-2 block border border-[#C8CCD1] bg-white">
                        {bannerSrc ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={bannerSrc}
                            alt={m.name}
                            className="aspect-[4/3] w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-[4/3] w-full items-center justify-center bg-[#EAECF0] p-4 text-center">
                            <span className="font-mono text-xs text-[#54595D]">
                              [Image: {m.slug}.jpg missing]
                            </span>
                          </div>
                        )}
                      </Link>

                      {/* Infobox Rows + Bio */}
                      <div className="mt-2 flex flex-1 flex-col justify-between border border-[#EAECF0] bg-white p-3 text-xs">
                        <div>
                          <div className="flex items-center justify-between border-b border-[#EAECF0] pb-1.5">
                            <span className="font-bold text-[#202122]">Pre-order status</span>
                            <span className={open ? "font-bold text-[#008000]" : "text-[#BA0000]"}>
                              {open ? "Open (real)" : f ? "Closed (too late)" : "None (redlink)"}
                            </span>
                          </div>

                          {m.bio ? (
                            <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#202122]">
                              {m.bio}
                            </p>
                          ) : (
                            <p className="mt-2.5 italic text-[#54595D]">
                              No bio provided. <span className="text-[#0645AD]">[who?]</span>
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#EAECF0] pt-2.5 text-xs">
                          {open ? (
                            <Link
                              href={`/form/${m.slug}`}
                              className="border border-[#0645AD] bg-[#0645AD] px-3 py-1 font-bold text-white"
                            >
                              Pre-order →
                            </Link>
                          ) : (
                            <span className="font-mono text-[11px] text-[#BA0000]">
                              {f ? "[Form locked by admin]" : "[Page does not exist]"}
                            </span>
                          )}

                          <Link href={`/about/${m.slug}`} className="text-[#0645AD] underline">
                            Main article
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </main>

          {/* Joke References / Footer */}
          <footer id="references" className="mt-10 border-t border-[#A2A9B1] pt-4 text-xs text-[#54595D]">
            <p className="font-serif text-base text-[#202122]">References</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5">
              <li>
                ^ “Meureun”, <em>{site.fullName} Official Lore</em>, retrieved yesterday.
              </li>
            </ol>
            <div className="mt-4 border border-[#A2A9B1] bg-[#F8F9FA] px-3 py-2 text-[11px]">
              Categories:{" "}
              <span className="text-[#0645AD]">
                <a href="https://comifuro.net" target="_blank" rel="noopener noreferrer" className="hover:underline">{site.event}</a> | Pre-orders | Impulsive purchases | Articles with unsourced statements
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}