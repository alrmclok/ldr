import { createAdminClient } from "@/lib/supabase/admin";

// Booth-level style code (one booth per deployment).
export async function getBoothStyleCode(): Promise<string | null> {
  const sb = createAdminClient();
  const { data } = await sb.from("booths").select("style_code").limit(1).maybeSingle();
  return (data?.style_code as string | null) ?? null;
}
