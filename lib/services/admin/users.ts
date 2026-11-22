import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

export type ServiceResult = { success: true } | { success: false; error: string };

async function guard(): Promise<ServiceResult | null> {
  try {
    await requirePermission("users.manage");
    return null;
  } catch (e) {
    if (e instanceof AuthorizationError) return { success: false, error: "You don't have permission to manage staff roles." };
    throw e;
  }
}

export async function assignRole(userId: string, roleId: string): Promise<ServiceResult> {
  const ids = z.object({ userId: z.string().uuid(), roleId: z.string().uuid() }).safeParse({ userId, roleId });
  if (!ids.success) return { success: false, error: "Choose a valid user and role." };

  const guardResult = await guard();
  if (guardResult) return guardResult;

  const supabase = createClient();
  const { error } = await (supabase.from("user_roles") as any).insert({ user_id: userId, role_id: roleId });
  if (error) {
    if (error.code === "23505") return { success: false, error: "User already has that role." };
    return { success: false, error: "Could not assign role." };
  }
  return { success: true };
}

/**
 * Removing a role is blocked if it would leave zero users holding the
 * 'admin' role anywhere in the system — the brief explicitly requires
 * preventing accidental removal of the final administrative access path.
 * This check runs regardless of who is being edited, since the risk is
 * "no admin left", not "this specific admin".
 */
export async function removeRole(userId: string, roleId: string): Promise<ServiceResult> {
  const ids = z.object({ userId: z.string().uuid(), roleId: z.string().uuid() }).safeParse({ userId, roleId });
  if (!ids.success) return { success: false, error: "Choose a valid user and role." };

  const guardResult = await guard();
  if (guardResult) return guardResult;

  const supabase = createClient();

  const { data: role, error: roleError } = await (supabase.from("roles") as any)
    .select("name")
    .eq("id", roleId)
    .maybeSingle();
  if (roleError || !role) {
    console.error("removeRole role lookup failed:", roleError?.message ?? "Role not found");
    return { success: false, error: "Could not verify this role. Refresh the page and try again." };
  }
  if (role.name === "admin") {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      console.error("removeRole current actor lookup failed:", authError?.message ?? "No authenticated user");
      return { success: false, error: "Could not verify your account. No role was removed." };
    }
    if (authData.user.id === userId) {
      return { success: false, error: "You cannot remove your own administrator role. Ask another administrator to make this change." };
    }

    const { count, error: countError } = await (supabase.from("user_roles") as any)
      .select("user_id", { count: "exact", head: true })
      .eq("role_id", roleId);
    if (countError) {
      console.error("removeRole administrator count failed:", countError.message);
      return { success: false, error: "Could not verify administrator coverage. No role was removed." };
    }
    if ((count ?? 0) <= 1) {
      return { success: false, error: "Cannot remove the last administrator. Assign another admin first." };
    }
  }

  const { data: removed, error } = await (supabase.from("user_roles") as any)
    .delete()
    .eq("user_id", userId)
    .eq("role_id", roleId)
    .select("user_id")
    .maybeSingle();
  if (error) {
    console.error("removeRole failed:", error.message);
    return { success: false, error: "Could not remove role." };
  }
  if (!removed) return { success: false, error: "This user does not currently hold the selected role." };
  return { success: true };
}
