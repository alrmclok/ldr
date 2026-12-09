import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const VIEW_ONLY = "This account is view only. Only a member can change their own data.";

// Who is logged in? Runs as the user, so row rules decide what they can see.
// Owner = view only (sees every member's orders). Member = edits only their own data.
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
  const role =
    owner && member ? `${member.name} · Owner` : owner ? "Owner (view only)" : member ? member.name : "No role yet";
  return {
    supabase,
    user,
    isOwner: owner,
    member,
    // No member row = nothing to edit (an owner-only login is view only).
    readOnly: !member,
    who: `${user.email ?? ""} · ${role}`,
  };
}

// For server actions that change data: only a login that has a member row may continue.
export async function getEditContext() {
  const ctx = await getAdminContext();
  const { member } = ctx;
  if (!member) return { ok: false as const };
  return { ok: true as const, supabase: ctx.supabase, user: ctx.user, member };
}
