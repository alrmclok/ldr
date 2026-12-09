import Link from "next/link";
import { site } from "@/lib/site";
import { logout } from "./actions";

const nav =
  "whitespace-nowrap rounded-card border border-line px-3 py-1.5 text-sm transition-colors hover:bg-surface-muted";

export function AdminHeader({
  who,
  back,
  viewOnly,
}: {
  who: string;
  back?: { href: string; label: string };
  // Owner-only logins are view only: no Products or Settings links.
  viewOnly?: boolean;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-4 py-3 sm:flex-nowrap">
        {/* Left: Brand / Back + User info */}
        <div className="min-w-0 flex-1">
          {back ? (
            <Link
              href={back.href}
              className="inline-block text-sm font-medium text-primary"
            >
              &larr; {back.label}
            </Link>
          ) : (
            <p className="truncate font-semibold">
              {site.shortName} admin{" "}
              <Link
                href="/"
                className="ml-1 text-xs font-normal text-primary underline"
              >
                Home
              </Link>
            </p>
          )}
          <p className="truncate text-xs text-muted">{who}</p>
        </div>

        {/* Right on desktop / Bottom row on mobile: Nav links */}
        {(back || !viewOnly) && (
        <nav
          aria-label="Admin navigation"
          className="order-3 flex w-full items-center gap-2 overflow-x-auto pt-1 sm:order-none sm:w-auto sm:pt-0"
        >
          {!back ? (
            <>
              <Link href="/admin/products" className={nav}>
                Products
              </Link>
              <Link href="/admin/settings" className={nav}>
                Settings
              </Link>
            </>
          ) : (
            <Link href="/" className={nav}>
              Home
            </Link>
          )}
        </nav>
        )}

        {/* Top-right: Always visible Log out */}
        <form action={logout} className="shrink-0">
          <button type="submit" className={nav}>
            Log out
          </button>
        </form>
      </div>
    </header>
  );
}