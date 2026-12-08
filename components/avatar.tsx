import { memberAvatarUrl } from "@/lib/avatar";

// Round profile photo, or a circle with the first letter when there is no photo.
export function Avatar({
  name,
  path,
  className = "h-16 w-16 text-xl",
}: {
  name: string;
  path?: string | null;
  className?: string;
}) {
  const url = memberAvatarUrl(path);
  const base = `shrink-0 rounded-full border-2 border-line ${className}`;
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`${base} object-cover`} />;
  }
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <span aria-hidden className={`${base} flex items-center justify-center bg-label font-bold text-label-fg`}>
      {initial}
    </span>
  );
}
