import Link from "next/link";

type Tab = "settings" | "products" | "questions";

// Small switcher between a member's pages. Keeps the chosen member for the owner.
export function MemberTabs({
  current,
  memberId,
  formId,
}: {
  current: Tab;
  memberId: string | null;
  formId?: string | null;
}) {
  const q = memberId ? `?member=${memberId}` : "";
  const tabs: { key: Tab; label: string; href: string }[] = [
    { key: "settings", label: "Settings", href: `/admin/settings${q}` },
    { key: "products", label: "Products", href: `/admin/products${q}` },
  ];
  if (formId) tabs.push({ key: "questions", label: "Questions", href: `/admin/forms/${formId}` });

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Member pages">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={
            t.key === current
              ? "rounded-card bg-primary px-3 py-1.5 text-sm text-primary-fg"
              : "rounded-card border border-line px-3 py-1.5 text-sm"
          }
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
