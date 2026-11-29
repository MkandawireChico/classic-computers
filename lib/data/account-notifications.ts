import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";

export interface MyNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  is_read: boolean;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: string;
}

/**
 * Explicit recipient filtering complements the RLS policy. Staff-only
 * role-targeted notifications remain outside this customer view.
 */
export async function getMyNotifications(): Promise<MyNotification[]> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return [];
  const { data, error } = await (supabase.from("notifications") as any)
    .select("id, type, title, body, is_read, related_entity_type, related_entity_id, created_at")
    .eq("recipient_user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("getMyNotifications failed:", error.message);
    throw new Error("Could not load your notifications. Please refresh the page and try again.");
  }
  return data ?? [];
}

export function notificationLink(notification: MyNotification): string | null {
  switch (notification.related_entity_type) {
    case "order":
      return `/account/orders/${notification.related_entity_id}`;
    case "repair_ticket":
      return `/account/repairs/${notification.related_entity_id}`;
    case "rental_booking":
      return `/account/rentals/${notification.related_entity_id}`;
    case "student_verification":
      return "/account/student-verification";
    case "referral":
      return "/account/referrals";
    default:
      return null;
  }
}
