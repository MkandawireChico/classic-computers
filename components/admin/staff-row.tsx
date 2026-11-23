"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { assignRoleAction, removeRoleAction } from "@/app/admin/users/actions";
import type { StaffUser, RoleOption } from "@/lib/data/admin/users";

export function StaffRow({ user, allRoles }: { user: StaffUser; allRoles: RoleOption[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState(allRoles.find((r) => !user.roles.includes(r.name))?.id ?? "");

  const availableToAdd = allRoles.filter((r) => !user.roles.includes(r.name));
  // A successful role change refreshes the row props. Keep the controlled
  // select on a role that is still available instead of retaining a stale ID.
  const effectiveSelectedRoleId = availableToAdd.some((r) => r.id === selectedRoleId)
    ? selectedRoleId
    : availableToAdd[0]?.id ?? "";

  function handleAdd() {
    if (!effectiveSelectedRoleId) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await assignRoleAction(user.id, effectiveSelectedRoleId);
        if (!result.success) setError(result.error);
        else router.refresh();
      } catch {
        setError("Could not assign this role. Refresh the page and try again.");
      }
    });
  }

  function handleRemove(roleName: string) {
    const role = allRoles.find((r) => r.name === roleName);
    if (!role) return;
    if (!window.confirm(`Remove the ${roleName} role from ${user.fullName ?? user.email ?? "this user"}?`)) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await removeRoleAction(user.id, role.id);
        if (!result.success) setError(result.error);
        else router.refresh();
      } catch {
        setError("Could not remove this role. Refresh the page and try again.");
      }
    });
  }

  return (
    <tr aria-busy={isPending} className="align-top">
      <td className="p-3">
        <p className="font-medium text-gray-900">{user.fullName ?? "Unnamed"}</p>
        <p className="text-xs text-gray-500">{user.email}</p>
      </td>
      <td className="p-3">
        <div className="flex flex-wrap gap-1">
          {user.roles.length === 0 ? (
            <span className="text-xs text-gray-400">No staff role (customer)</span>
          ) : (
            user.roles.map((r) => (
              <Badge key={r} variant="info" className="flex items-center gap-1">
                {r}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRemove(r)}
                  aria-label={`Remove ${r} role`}
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded text-brand-900 transition-colors hover:bg-white/70 hover:text-status-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  ×
                </button>
              </Badge>
            ))
          )}
        </div>
        {error ? <p role="alert" aria-live="assertive" className="mt-2 text-xs font-medium text-status-danger">{error}</p> : null}
      </td>
      <td className="p-3">
        {availableToAdd.length > 0 ? (
          <div className="flex gap-1">
            <select
              value={effectiveSelectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              disabled={isPending}
              aria-label={`Choose a role to assign to ${user.fullName ?? user.email ?? "this user"}`}
              className="min-h-11 min-w-0 rounded-card border border-surface-border bg-white px-2 py-1 text-xs text-navy-900 outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {availableToAdd.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isPending}
              onClick={handleAdd}
              className="min-h-11 rounded-card border border-surface-border px-3 py-1 text-xs font-semibold transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Saving…" : "Add"}
            </button>
          </div>
        ) : (
          <span className="text-xs text-gray-400">All roles assigned</span>
        )}
      </td>
    </tr>
  );
}
