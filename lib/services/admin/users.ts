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
  const { data: removed, error } = await (supabase as any).rpc("remove_user_role_atomic", {
    p_user_id: userId,
    p_role_id: roleId,
  });

  if (error) {
    console.error("removeRole failed:", { code: error.code, message: error.message });
    const message = error.message.toLowerCase();
    if (message.includes("your own administrator role")) {
      return { success: false, error: "You cannot remove your own administrator role. Ask another administrator to make this change." };
    }
    if (message.includes("last administrator")) {
      return { success: false, error: "Cannot remove the last administrator. Assign another admin first." };
    }
    if (message.includes("permission")) {
      return { success: false, error: "You don't have permission to manage staff roles." };
    }
    return { success: false, error: "Could not remove role. Refresh the page and try again." };
  }

  if (!removed) return { success: false, error: "This user does not currently hold the selected role." };
  return { success: true };
}
