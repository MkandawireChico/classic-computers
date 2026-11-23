import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { NotificationPreferencesManager } from "@/components/admin/notification-preferences-manager";

export default async function AdminNotificationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) notFound();
  const supabase = createClient();
  const { data, error } = await (supabase.from("notification_preferences") as any)
    .select("category,enabled").eq("user_id", user.id);
  if (error) {
    console.error("Admin notification preferences:", error.message);
    throw new Error("Could not load notification preferences.");
  }
  const initial: Record<string, boolean> = {};
  for (const row of data ?? []) initial[row.category] = row.enabled;
  return <div className="space-y-6">
    <AdminPageHeader eyebrow="Administration · Personal settings" title="Notification preferences" description="Manage the notification categories shown in your admin notification bell." />
    <NotificationPreferencesManager initial={initial} />
  </div>;
}
