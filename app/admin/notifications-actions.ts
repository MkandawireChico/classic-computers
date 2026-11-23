"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markNotificationRead(notificationId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false as const, error: "Not signed in." };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
    return { success: false as const, error: "Invalid notification." };
  }

  const { data: notification, error: lookupError } = await (supabase.from("notifications") as any)
    .select("id,recipient_user_id,recipient_role_id")
    .eq("id", notificationId)
    .maybeSingle();
  if (lookupError || !notification) return { success: false as const, error: "Notification not found." };

  if (notification.recipient_role_id) {
    const { error } = await supabase.rpc("mark_role_notification_read" as any, { p_notification_id: notificationId } as any);
    if (error) {
      console.error("markNotificationRead role receipt failed:", error.message);
      return { success: false as const, error: "Could not update notification." };
    }
  } else if (notification.recipient_user_id === user.id) {
    const { error } = await (supabase.from("notifications") as any)
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("recipient_user_id", user.id);
    if (error) return { success: false as const, error: "Could not update notification." };
  } else {
    return { success: false as const, error: "Notification not available to this user." };
  }
  revalidatePath("/admin", "layout");
  return { success: true as const };
}

export async function updateNotificationPreference(category: string, enabled: boolean) {
  const allowed = new Set(["procurement_approvals", "procurement_budget", "supplier_deliveries", "supplier_contracts", "supplier_compliance", "customer_orders", "system"]);
  if (!allowed.has(category) || typeof enabled !== "boolean") {
    return { success: false as const, error: "Invalid notification preference." };
  }
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false as const, error: "Not signed in." };
  const { error } = await supabase.rpc("set_notification_preference" as any, { p_category: category, p_enabled: enabled } as any);
  if (error) {
    console.error("updateNotificationPreference failed:", error.message);
    return { success: false as const, error: "Could not save notification preference." };
  }
  revalidatePath("/admin/notifications");
  revalidatePath("/admin", "layout");
  return { success: true as const };
}
