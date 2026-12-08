// Public URL of a member profile photo (bucket `member-avatars`, public).
export function memberAvatarUrl(path: string | null | undefined): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return `${base}/storage/v1/object/public/member-avatars/${path}`;
}
