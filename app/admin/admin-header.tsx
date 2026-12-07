import Link from "next/link";
import { site } from "@/lib/site";
import { logout } from "./actions";

export function AdminHeader({ who, back }: { who: string; back?: { href: string; label: string } }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          {back ? (
            <Link href={back.href} className="text-sm font-medium text-primary">
              &larr; {back.label}
            </Link>
          ) : (
            <p className="font-semibold">{site.shortName} admin</p>
          )}
          <p className="truncate text-xs text-muted">{who}</p>
        </div>
        <form action={logout}>
          <button className="rounded-card border border-line px-3 py-1.5 text-sm">Log out</button>
        </form>
      </div>
    </header>
  );
}
