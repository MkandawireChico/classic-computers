import "server-only";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";

export interface AccountDashboardSummary {
  displayName: string | null;
  totalOrderCount: number | null;
  activeRepairCount: number | null;
  activeRentalCount: number | null;
  recentOrders: Array<{ id: string; order_number: string; order_status: string; payment_status: string; created_at: string; total: number }>;
  activeRepairs: Array<{ id: string; ticket_number: string; device_type: string; status: string; created_at: string }>;
  activeRentals: Array<{ id: string; status: string; product_name: string | null; start_date: string; end_date: string; quantity: number; created_at: string }>;
  studentStatus: string | null;
  recentEnquiries: Array<{ id: string; topic: string; status: string; created_at: string }>;
  referralCode: string | null;
  unreadNotificationCount: number | null;
}

const REPAIR_ACTIVE_STATUSES = ["checked_in", "diagnosing", "quoted", "awaiting_approval", "in_progress", "ready_for_pickup"];
const RENTAL_ACTIVE_STATUSES = ["requested", "approved", "ready", "active", "overdue"];

/**
 * Queries use explicit customer ownership filters alongside database RLS.
 * This function exists only to keep the
 * dashboard page itself from turning into a wall of individual queries.
 * Deliberately small limits (3-5 rows) per section — this is a summary,
 * not an analytics page.
 */
export async function getAccountDashboardSummary(): Promise<AccountDashboardSummary> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) {
    return {
      displayName: null,
      totalOrderCount: null,
      activeRepairCount: null,
      activeRentalCount: null,
      recentOrders: [],
      activeRepairs: [],
      activeRentals: [],
      studentStatus: null,
      recentEnquiries: [],
      referralCode: null,
      unreadNotificationCount: null,
    };
  }

  const [orders, repairs, rentals, customer, enquiries, notifications, profile] = await Promise.all([
    (supabase.from("orders") as any).select("id, order_number, order_status, payment_status, created_at, total", { count: "exact" }).eq("customer_id", user.id).order("created_at", { ascending: false }).limit(3),
    (supabase.from("repair_tickets") as any).select("id, ticket_number, device_type, status, created_at", { count: "exact" }).eq("customer_id", user.id).in("status", REPAIR_ACTIVE_STATUSES).order("created_at", { ascending: false }).limit(5),
    (supabase.from("rental_bookings") as any)
      .select("id, status, start_date, end_date, quantity, created_at, rental_products ( products ( name ) )", { count: "exact" })
      .eq("customer_id", user.id)
      .in("status", RENTAL_ACTIVE_STATUSES)
      .order("created_at", { ascending: false })
      .limit(5),
    (supabase.from("customers") as any).select("student_status, referral_code").eq("id", user.id).maybeSingle(),
    (supabase.from("enquiries") as any).select("id, topic, status, created_at").eq("customer_id", user.id).order("created_at", { ascending: false }).limit(3),
    (supabase.from("notifications") as any).select("id", { count: "exact", head: true }).eq("recipient_user_id", user.id).eq("is_read", false),
    (supabase.from("profiles") as any).select("full_name").eq("id", user.id).maybeSingle(),
  ]);

  const queryErrors = [
    orders.error,
    repairs.error,
    rentals.error,
    customer.error,
    enquiries.error,
    notifications.error,
    profile.error,
  ].filter(Boolean);
  if (queryErrors.length > 0) {
    console.error("getAccountDashboardSummary failed:", queryErrors.map((queryError: any) => queryError.message));
    throw new Error("Could not load your account overview. Please refresh the page and try again.");
  }

  return {
    displayName: profile.data?.full_name ?? null,
    totalOrderCount: orders.count ?? null,
    activeRepairCount: repairs.count ?? null,
    activeRentalCount: rentals.count ?? null,
    recentOrders: (orders.data ?? []).map((o: any) => ({ ...o, total: Number(o.total) })),
    activeRepairs: repairs.data ?? [],
    activeRentals: (rentals.data ?? []).map((r: any) => ({
      id: r.id,
      status: r.status,
      start_date: r.start_date,
      end_date: r.end_date,
      quantity: r.quantity,
      created_at: r.created_at,
      product_name: r.rental_products?.products?.name ?? null,
    })),
    studentStatus: customer.data?.student_status ?? null,
    recentEnquiries: enquiries.data ?? [],
    referralCode: customer.data?.referral_code ?? null,
    unreadNotificationCount: notifications.count ?? null,
  };
}
