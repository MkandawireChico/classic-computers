import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  ordersAwaitingAction: number; // confirmed + processing
  readyForPickupOrders: number;
  outForDeliveryOrders: number;
  salesTotalMwk: number; // sum of `total` for completed orders
  lowStockCount: number;
  outOfStockCount: number;
  pendingEnquiries: number;
  pendingCorporateEnquiries: number;
  pendingRepairs: number;
  unassignedRepairs: number;
  activeRentals: number;
  requestedRentals: number;
  overdueRentals: number;
  pendingStudentVerifications: number;
}

export interface RecentOrder {
  id: string;
  order_number: string;
  created_at: string;
  order_status: string;
  total: number;
}

export interface RecentReview {
  id: string;
  rating: number;
  status: string;
  created_at: string;
  product_name: string | null;
}

export interface RecentMovement {
  id: string;
  movement_type: string;
  quantity_delta: number;
  created_at: string;
  product_name: string | null;
}

/**
 * Count queries request exact row counts without loading full result sets.
 * The completed-sales summary is the exception because the current schema
 * has no dedicated aggregate RPC for this dashboard metric.
 */
export interface DashboardAccess {
  orders: boolean;
  sales: boolean;
  inventory: boolean;
  enquiries: boolean;
  repairs: boolean;
  rentals: boolean;
  students: boolean;
}

/**
 * Only query dashboard data for modules the current staff member is
 * permitted to view. RLS remains the enforcement boundary.
 */
export async function getDashboardStats(access: DashboardAccess): Promise<DashboardStats> {
  const supabase = createClient();
  const emptyResult = () => Promise.resolve({ count: 0, data: null, error: null });
  const completedSalesResult = access.sales
    ? (async () => {
        let total = 0;
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await (supabase.from("orders") as any)
            .select("total")
            .eq("order_status", "completed")
            .order("id", { ascending: true })
            .range(offset, offset + 999);
          if (error) return { count: null, data: null, error };
          for (const row of data ?? []) total += Number(row.total);
          if (!data || data.length < 1000) break;
        }
        return { count: null, data: [{ total }], error: null };
      })()
    : emptyResult();

  const [
    totalOrders,
    pendingOrders,
    confirmedOrders,
    processingOrders,
    readyForPickupOrders,
    outForDeliveryOrders,
    lowStock,
    outOfStock,
    pendingEnquiries,
    pendingCorporateEnquiries,
    pendingRepairs,
    unassignedRepairs,
    activeRentals,
    requestedRentals,
    overdueRentals,
    pendingStudents,
    completedOrdersSum,
  ] = await Promise.all([
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }) : emptyResult(),
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }).eq("order_status", "pending") : emptyResult(),
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }).eq("order_status", "confirmed") : emptyResult(),
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }).eq("order_status", "processing") : emptyResult(),
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }).eq("order_status", "ready_for_pickup") : emptyResult(),
    access.orders ? (supabase.from("orders") as any).select("id", { count: "exact", head: true }).eq("order_status", "out_for_delivery") : emptyResult(),
    access.inventory ? (supabase.from("inventory") as any).select("id", { count: "exact", head: true }).eq("status", "low_stock") : emptyResult(),
    access.inventory ? (supabase.from("inventory") as any).select("id", { count: "exact", head: true }).eq("status", "out_of_stock") : emptyResult(),
    access.enquiries ? (supabase.from("enquiries") as any).select("id", { count: "exact", head: true }).eq("status", "new") : emptyResult(),
    access.enquiries ? (supabase.from("corporate_enquiries") as any).select("id", { count: "exact", head: true }).eq("status", "new") : emptyResult(),
    access.repairs ? (supabase.from("repair_tickets") as any).select("id", { count: "exact", head: true }).not("status", "in", "(completed,cancelled)") : emptyResult(),
    access.repairs ? (supabase.from("repair_tickets") as any).select("id", { count: "exact", head: true }).not("status", "in", "(completed,cancelled)").is("assigned_technician_id", null) : emptyResult(),
    access.rentals ? (supabase.from("rental_bookings") as any).select("id", { count: "exact", head: true }).eq("status", "active") : emptyResult(),
    access.rentals ? (supabase.from("rental_bookings") as any).select("id", { count: "exact", head: true }).eq("status", "requested") : emptyResult(),
    access.rentals ? (supabase.from("rental_bookings") as any).select("id", { count: "exact", head: true }).eq("status", "overdue") : emptyResult(),
    access.students ? (supabase.from("student_verifications") as any).select("id", { count: "exact", head: true }).eq("status", "pending") : emptyResult(),
    completedSalesResult,
  ]);

  const queryResults = [
    ["totalOrders", totalOrders], ["pendingOrders", pendingOrders],
    ["confirmedOrders", confirmedOrders], ["processingOrders", processingOrders],
    ["readyForPickupOrders", readyForPickupOrders], ["outForDeliveryOrders", outForDeliveryOrders],
    ["lowStock", lowStock], ["outOfStock", outOfStock],
    ["pendingEnquiries", pendingEnquiries], ["pendingCorporateEnquiries", pendingCorporateEnquiries],
    ["pendingRepairs", pendingRepairs], ["unassignedRepairs", unassignedRepairs],
    ["activeRentals", activeRentals], ["requestedRentals", requestedRentals],
    ["overdueRentals", overdueRentals], ["pendingStudents", pendingStudents],
    ["completedOrdersSum", completedOrdersSum],
  ] as const;
  const errors = queryResults.filter(([, result]) => result.error);
  if (errors.length > 0) {
    console.error(
      "getDashboardStats failed:",
      errors.map(([query, result]) => ({
        query,
        error: result.error,
      })),
    );
    throw new Error("Could not load dashboard data. Please refresh the page and try again.");
  }

  const salesTotalMwk = ((completedOrdersSum.data ?? []) as any[]).reduce(
    (sum, row) => sum + Number(row.total),
    0,
  );

  return {
    totalOrders: totalOrders.count ?? 0,
    pendingOrders: pendingOrders.count ?? 0,
    ordersAwaitingAction: (confirmedOrders.count ?? 0) + (processingOrders.count ?? 0),
    readyForPickupOrders: readyForPickupOrders.count ?? 0,
    outForDeliveryOrders: outForDeliveryOrders.count ?? 0,
    salesTotalMwk,
    lowStockCount: lowStock.count ?? 0,
    outOfStockCount: outOfStock.count ?? 0,
    pendingEnquiries: pendingEnquiries.count ?? 0,
    pendingCorporateEnquiries: pendingCorporateEnquiries.count ?? 0,
    pendingRepairs: pendingRepairs.count ?? 0,
    unassignedRepairs: unassignedRepairs.count ?? 0,
    activeRentals: activeRentals.count ?? 0,
    requestedRentals: requestedRentals.count ?? 0,
    overdueRentals: overdueRentals.count ?? 0,
    pendingStudentVerifications: pendingStudents.count ?? 0,
  };
}

export async function getRecentOrders(limit = 5): Promise<RecentOrder[]> {
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 5;
  const supabase = createClient();
  const { data, error } = await (supabase.from("orders") as any)
    .select("id, order_number, created_at, order_status, total")
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) {
    console.error("getRecentOrders failed:", error.message);
    throw new Error("Could not load recent orders. Please refresh the page and try again.");
  }
  return data ?? [];
}

export async function getRecentReviews(limit = 5): Promise<RecentReview[]> {
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 5;
  const supabase = createClient();
  const { data, error } = await (supabase.from("reviews") as any)
    .select("id, rating, status, created_at, products ( name )")
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) {
    console.error("getRecentReviews failed:", error.message);
    throw new Error("Could not load recent reviews. Please refresh the page and try again.");
  }
  return (data ?? []).map((row: any) => ({
    id: row.id,
    rating: row.rating,
    status: row.status,
    created_at: row.created_at,
    product_name: row.products?.name ?? null,
  }));
}

export async function getRecentInventoryMovements(limit = 5): Promise<RecentMovement[]> {
  const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 5;
  const supabase = createClient();
  const { data, error } = await (supabase.from("inventory_movements") as any)
    .select("id, movement_type, quantity_delta, created_at, inventory ( products ( name ) )")
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) {
    console.error("getRecentInventoryMovements failed:", error.message);
    throw new Error("Could not load recent inventory movements. Please refresh the page and try again.");
  }
  return (data ?? []).map((row: any) => ({
    id: row.id,
    movement_type: row.movement_type,
    quantity_delta: row.quantity_delta,
    created_at: row.created_at,
    product_name: row.inventory?.products?.name ?? null,
  }));
}
