import "server-only";
import { createClient } from "@supabase/supabase-js";

// Bypasses row rules. Only for trusted server code: creating orders (step 2),
// proof uploads and status page lookups by token (step 3). Never import in client code.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
