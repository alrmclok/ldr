import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Who is logged in? Runs as the user, so row rules decide what they can see.
export async function getAdminContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const [{ data: isOwner }, { data: member }] = await Promise.all([
    supabase.rpc("is_owner"),
    supabase.from("members").select("id, name").eq("user_id", user.id).maybeSingle(),
  ]);
  const owner = Boolean(isOwner);
  return {
    supabase,
    user,
    isOwner: owner,
    member,
    who: `${user.email ?? ""} · ${owner ? "Owner" : member ? member.name : "No role yet"}`,
  };
}
