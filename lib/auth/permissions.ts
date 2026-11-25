import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * Server-side permission check. Call this at the top of every Server Action
 * and Route Handler that performs a privileged operation — never rely on
 * whether an admin nav link was rendered client-side.
 *
 * This mirrors the has_permission() SQL helper used in RLS policies
 * (see supabase/migrations). The two layers are intentionally redundant:
 * RLS protects the data even if a code path forgets this check, and this
 * check lets the app fail fast with a clear error instead of a raw
 * Postgres permission-denied error leaking to the user.
 *
 * The actual permission catalogue (products.write, orders.manage, ...) is
 * defined in the `permissions` table and seeded via migration in Phase 2 —
 * this function is the foundation it plugs into, not a stand-in policy
 * engine of its own.
 */
export async function requirePermission(permissionKey: string): Promise<{ userId: string }> {
  const supabase = createClient();
  const user = await getCurrentUser();

  if (!user) {
    throw new AuthorizationError("Not signed in.");
  }

  const { data, error } = await (supabase.rpc as any)("has_permission", {
    uid: user.id,
    permission_key: permissionKey,
  });

  if (error) {
    console.error("requirePermission lookup failed:", { permissionKey, message: error.message });
    throw new PermissionCheckError("Could not verify your access rights. Please refresh the page and try again.");
  }

  if (!data) {
    throw new AuthorizationError(`Missing permission: ${permissionKey}`);
  }

  return { userId: user.id };
}

export class PermissionCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermissionCheckError";
  }
}

export class AuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthorizationError";
  }
}

async function getRoleAssignmentsForUser(userId: string) {
  const supabase = createClient();
  const { data, error } = await (supabase.from("user_roles") as any)
    .select("role_id, roles ( name, role_permissions ( permissions ( key ) ) )")
    .eq("user_id", userId);

  if (error) {
    console.error("getRoleAssignmentsForUser failed:", error.message);
    throw new Error("Could not verify your staff permissions. Please refresh the page and try again.");
  }
  return data ?? [];
}

export async function getPermissionsForUser(userId: string): Promise<Set<string>> {
  const assignments = await getRoleAssignmentsForUser(userId);
  const keys = new Set<string>();

  for (const row of assignments as Array<{ roles?: { role_permissions?: Array<{ permissions?: { key?: string | null } | null }> | null } | null }>) {
    for (const rolePermission of row.roles?.role_permissions ?? []) {
      const key = rolePermission.permissions?.key;
      if (key) keys.add(key);
    }
  }

  return keys;
}

export const getMyRoleAssignments = cache(async function getMyRoleAssignments() {
  const user = await getCurrentUser();
  if (!user) return [];

  return getRoleAssignmentsForUser(user.id);
});

/**
 * Returns the full set of permission keys the current user holds, via
 * user_roles -> role_permissions -> permissions. Used to render the admin
 * sidebar/nav (show only links the user can actually use) — this is a UX
 * convenience, same as everywhere else in this codebase: the real
 * boundary for any admin mutation is still requirePermission() (or RLS)
 * called server-side at the point of action, never "the link wasn't
 * rendered so they can't get here."
 */
export const getMyPermissions = cache(async function getMyPermissions(): Promise<Set<string>> {
  const user = await getCurrentUser();
  if (!user) return new Set<string>();
  return getPermissionsForUser(user.id);
});

export const getMyRoleNames = cache(async function getMyRoleNames(): Promise<Set<string>> {
  const assignments = await getMyRoleAssignments();
  return new Set(assignments.map((row: { roles?: { name?: string | null } | null }) => row.roles?.name).filter((name: string | null | undefined): name is string => Boolean(name)));
});
