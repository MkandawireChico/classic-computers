import "server-only";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyRoleAssignments } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
  recipient_role_id?: string | null;
  recipient_user_id?: string | null;
}

/**
 * Notifications visible to the current staff member: ones addressed to
 * them directly, plus ones addressed to any role they hold (e.g. every
 * order.created notification goes to admin/staff/sales via
 * recipient_role_id — see create_order() in 0032/0033).
 */
export async function getMyAdminNotifications(limit = 20): Promise<AdminNotification[]> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return [];

  const roleAssignments = await getMyRoleAssignments();
  const roleIds = roleAssignments.map((assignment: { role_id: string }) => assignment.role_id);

  let query = (supabase.from("notifications") as any)
    .select("id, type, title, body, is_read, related_entity_type, related_entity_id, created_at, recipient_role_id, recipient_user_id")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (roleIds.length > 0) {
    query = query.or(`recipient_user_id.eq.${user.id},recipient_role_id.in.(${roleIds.join(",")})`);
  } else {
    query = query.eq("recipient_user_id", user.id);
  }

  const { data, error } = await query;
  if (error) {
    console.error("getMyAdminNotifications failed:", error.message);
    return [];
  }
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const ids = rows.filter((row: any) => row.recipient_role_id).map((row: any) => row.id);
  const [statesResult, preferencesResult] = await Promise.all([
    ids.length ? (supabase.from("notification_user_states") as any).select("notification_id,is_read").eq("user_id", user.id).in("notification_id", ids) : Promise.resolve({ data: [], error: null }),
    (supabase.from("notification_preferences") as any).select("category,enabled").eq("user_id", user.id),
  ]);
  if (statesResult.error) console.error("getMyAdminNotifications read states:", statesResult.error.message);
  if (preferencesResult.error) console.error("getMyAdminNotifications preferences:", preferencesResult.error.message);
  const readStates = new Map((statesResult.data ?? []).map((state: any) => [state.notification_id, state.is_read]));
  const preferences = new Map((preferencesResult.data ?? []).map((preference: any) => [preference.category, preference.enabled]));
  const categoryFor = (type: string) => {
    if (type.startsWith("procurement.budget.awaiting_approval") || type.startsWith("procurement.purchase_order.awaiting_approval")) return "procurement_approvals";
    if (type.startsWith("procurement.budget")) return "procurement_budget";
    if (type.startsWith("procurement.delivery")) return "supplier_deliveries";
    if (type.startsWith("procurement.contract")) return "supplier_contracts";
    if (type.startsWith("procurement.compliance")) return "supplier_compliance";
    if (type.startsWith("order.")) return "customer_orders";
    return "system";
  };
  return rows
    .filter((row: any) => preferences.get(categoryFor(row.type)) !== false)
    .map((row: any) => ({
      ...row,
      is_read: row.recipient_role_id ? readStates.get(row.id) === true : row.is_read,
    }));
}

export async function getUnreadAdminNotificationCount(): Promise<number> {
  const notifications = await getMyAdminNotifications(50);
  return notifications.filter((n) => !n.is_read).length;
}
