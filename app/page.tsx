import { site } from "@/lib/site";

// Placeholder landing page. The member list comes in step 7.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-3xl font-semibold">{site.shortName}</h1>
      <p className="text-muted">{site.fullName}</p>
      <p className="rounded-card border border-line bg-surface px-4 py-2 text-sm">
        Pre-orders for {site.event} are coming soon!
      </p>
    </main>
  );
}
