import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface AdminOrderListItem {
  id: string;
  order_number: string;
  created_at: string;
  order_status: string;
  payment_status: string;
  fulfillment_type: string;
  total: number;
  verified_received: number;
  outstanding_balance: number | null;
  ledger_recorded: boolean;
  customer_name: string | null;
  guest_name: string | null;
}

export interface AdminOrderFilters {
  query?: string;
  status?: string;
  paymentStatus?: string;
  fulfillmentType?: string;
  page?: number;
  pageSize?: number;
}


export async function getAdminOrderOverview() {
  const supabase = createClient();
  const [all, pending, inProgress, paymentDue, completed] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("order_status", "pending"),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("order_status", ["confirmed", "processing", "ready_for_pickup", "out_for_delivery"]),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("payment_status", ["unpaid", "partial"]),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("order_status", "completed"),
  ]);
  const failed = [all, pending, inProgress, paymentDue, completed].find((result) => result.error);
  if (failed?.error) {
    console.error("getAdminOrderOverview failed:", failed.error.message);
    throw new Error("Could not load the order overview. Please refresh and try again.");
  }
  return {
    total: all.count ?? 0,
    pending: pending.count ?? 0,
    inProgress: inProgress.count ?? 0,
    paymentDue: paymentDue.count ?? 0,
    completed: completed.count ?? 0,
  };
}

export async function listAdminOrders(filters: AdminOrderFilters) {
  const supabase = createClient();
  const requestedPage = filters.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const requestedPageSize = filters.pageSize ?? 25;
  const pageSize = Number.isSafeInteger(requestedPageSize) && requestedPageSize > 0 ? Math.min(requestedPageSize, 100) : 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = (supabase.from("orders") as any)
    .select(
      `
      id, order_number, created_at, order_status, payment_status, fulfillment_type, total,
      guest_name,
      customers ( profiles ( full_name ) )
    `,
      { count: "exact" },
    )
    .order("created_at", { ascending: false });

  if (filters.status && ["pending", "confirmed", "processing", "ready_for_pickup", "out_for_delivery", "completed", "cancelled", "refunded"].includes(filters.status)) query = query.eq("order_status", filters.status);
  if (filters.paymentStatus && ["unpaid", "paid", "partial", "partially_refunded", "refunded"].includes(filters.paymentStatus)) query = query.eq("payment_status", filters.paymentStatus);
  if (filters.fulfillmentType && ["pickup", "delivery"].includes(filters.fulfillmentType)) query = query.eq("fulfillment_type", filters.fulfillmentType);
  const searchTerm = filters.query?.trim().slice(0, 100);
  if (searchTerm) {
    query = query.ilike("order_number", `%${searchTerm}%`);
  }

  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("listAdminOrders failed:", error.message);
    throw new Error("Could not load orders. Please refresh the page and try again.");
  }

  const rows = data ?? [];
  const orderIds = rows.map((row: any) => row.id);
  const transactionResult = orderIds.length
    ? await supabase.from("order_payment_transactions")
        .select("order_id, transaction_type, amount")
        .in("order_id", orderIds)
    : { data: [], error: null };

  if (transactionResult.error) {
    console.error("listAdminOrders payment reconciliation failed:", transactionResult.error.message);
    throw new Error("Could not load order payment balances. Please refresh the page and try again.");
  }

  const totals = new Map<string, number>();
  const ledgerOrders = new Set<string>();
  for (const transaction of transactionResult.data ?? []) {
    ledgerOrders.add(transaction.order_id);
    const amount = Number(transaction.amount) * (transaction.transaction_type === "refund" ? -1 : 1);
    totals.set(transaction.order_id, (totals.get(transaction.order_id) ?? 0) + amount);
  }

  const items: AdminOrderListItem[] = rows.map((row: any) => {
    const ledgerRecorded = ledgerOrders.has(row.id);
    const verifiedReceived = totals.get(row.id) ?? 0;
    // Older paid/partial/refunded orders predate the transaction ledger.
    // Their actual balance is unknown until staff reconcile verified evidence.
    const outstandingBalance = !ledgerRecorded && row.payment_status !== "unpaid"
      ? null
      : row.payment_status === "refunded" || row.payment_status === "partially_refunded"
        ? 0
        : Math.max(Number(row.total) - verifiedReceived, 0);

    return {
      id: row.id,
      order_number: row.order_number,
      created_at: row.created_at,
      order_status: row.order_status,
      payment_status: row.payment_status,
      fulfillment_type: row.fulfillment_type,
      total: Number(row.total),
      verified_received: verifiedReceived,
      outstanding_balance: outstandingBalance,
      ledger_recorded: ledgerRecorded,
      customer_name: row.customers?.profiles?.full_name ?? null,
      guest_name: row.guest_name,
    };
  });

  return { items, total: count ?? items.length, page, pageSize };
}

export interface AdminOrderDetail {
  id: string;
  order_number: string;
  created_at: string;
  order_status: string;
  payment_status: string;
  fulfillment_type: string;
  payment_method: string;
  subtotal: number;
  discount_total: number;
  total: number;
  currency: string;
  notes: string | null;
  internal_notes: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  guest_email: string | null;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_snapshot: any;
  stockAllocation: { expectedQuantity: number; recordedQuantity: number; movementCount: number; reconciled: boolean };
  courierDispatch: { dispatch_status: string; tracking_reference: string | null; customer_update: string | null; dispatched_at: string | null; delivered_at: string | null } | null;
  physicalFulfilment: { status: string; picked_by: string | null; picked_by_name: string | null; picked_at: string | null; packed_by: string | null; packed_by_name: string | null; packed_at: string | null; checks: Array<{ order_item_id: string; picked: boolean; inspected: boolean; updated_by: string | null; updated_at: string; picked_by: string | null; picked_by_name: string | null; picked_at: string | null; inspected_by: string | null; inspected_by_name: string | null; inspected_at: string | null }> };
  items: Array<{
    id: string;
    product_name_snapshot: string;
    sku_snapshot: string;
    unit_price: number;
    quantity: number;
    discount_amount: number;
    line_total: number;
  }>;
  statusHistory: Array<{ from_status: string | null; to_status: string; created_at: string }>;
  paymentHistory: Array<{ from_status: string | null; to_status: string; created_at: string }>;
  paymentTransactions: Array<{ id: string; transaction_type: string; provider: string; amount: number; currency: string; provider_reference: string | null; created_at: string }>;
}

export async function getAdminOrderById(id: string): Promise<AdminOrderDetail | null> {
  const supabase = createClient();

  const { data: order, error } = await (supabase
    .from("orders") as any)
    .select(`
      id, order_number, created_at, order_status, payment_status, fulfillment_type, payment_method,
      subtotal, discount_total, total, currency, notes, internal_notes, guest_name, guest_phone, guest_email, customer_id,
      delivery_snapshot,
      customers ( profiles ( full_name, phone ) )
    `)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("getAdminOrderById failed:", error.message);
    throw new Error("Could not load this order. Please refresh the page and try again.");
  }
  if (!order) return null;

  const [itemsResult, historyResult, paymentHistoryResult, transactionsResult, courierDispatchResult, stockMovementsResult, fulfilmentTaskResult, fulfilmentChecksResult] = await Promise.all([
    (supabase.from("order_items") as any)
      .select("id, product_name_snapshot, sku_snapshot, unit_price, quantity, discount_amount, line_total")
      .eq("order_id", id),
    (supabase.from("order_status_history") as any)
      .select("from_status, to_status, created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("order_payment_history")
      .select("from_status, to_status, created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("order_payment_transactions")
      .select("id, transaction_type, provider, amount, currency, provider_reference, created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
    (supabase.from("order_courier_dispatches") as any)
      .select("dispatch_status, tracking_reference, customer_update, dispatched_at, delivered_at")
      .eq("order_id", id)
      .maybeSingle(),
    (supabase.from("inventory_movements") as any)
      .select("quantity_delta, movement_type")
      .eq("reference_type", "order")
      .eq("reference_id", id)
      .eq("movement_type", "sale"),
    (supabase.from("order_fulfilment_tasks") as any)
      .select("status, picked_by, picked_at, packed_by, packed_at")
      .eq("order_id", id).maybeSingle(),
    (supabase.from("order_fulfilment_item_checks") as any)
      .select("order_item_id, picked, inspected, updated_by, updated_at, picked_by, picked_at, inspected_by, inspected_at")
      .eq("order_id", id),
  ]);
  if (itemsResult.error || historyResult.error || paymentHistoryResult.error || transactionsResult.error || courierDispatchResult.error || stockMovementsResult.error || fulfilmentTaskResult.error || fulfilmentChecksResult.error) {
    console.error("getAdminOrderById related data failed:", {
      items: itemsResult.error?.message,
      history: historyResult.error?.message,
      paymentHistory: paymentHistoryResult.error?.message,
      transactions: transactionsResult.error?.message,
      courierDispatch: courierDispatchResult.error?.message,
      stockMovements: stockMovementsResult.error?.message,
      fulfilmentTask: fulfilmentTaskResult.error?.message,
      fulfilmentChecks: fulfilmentChecksResult.error?.message,
    });
    throw new Error("Could not load the full order history. Please refresh the page and try again.");
  }
  const items = itemsResult.data ?? [];
  const fulfilmentChecks = fulfilmentChecksResult.data ?? [];
  const staffIds = Array.from(new Set([
    fulfilmentTaskResult.data?.picked_by,
    fulfilmentTaskResult.data?.packed_by,
    ...fulfilmentChecks.flatMap((check: any) => [check.picked_by, check.inspected_by]),
  ].filter((value): value is string => Boolean(value))));
  const staffProfilesResult = staffIds.length
    ? await (supabase.from("profiles") as any).select("id, full_name").in("id", staffIds)
    : { data: [], error: null };
  if (staffProfilesResult.error) {
    console.error("Order fulfilment staff lookup failed:", staffProfilesResult.error.message);
  }
  const staffNames = new Map<string, string | null>((staffProfilesResult.data ?? []).map((profile: any): [string, string | null] => [profile.id, profile.full_name ?? null]));
  const history = historyResult.data;
  const expectedQuantity = items.reduce((sum: number, item: any) => sum + Number(item.quantity), 0);
  const stockMovements = stockMovementsResult.data ?? [];
  const recordedQuantity = stockMovements.reduce((sum: number, movement: any) => sum + Math.abs(Number(movement.quantity_delta)), 0);
  const stockAllocation = {
    expectedQuantity,
    recordedQuantity,
    movementCount: stockMovements.length,
    reconciled: expectedQuantity > 0 && recordedQuantity === expectedQuantity && stockMovements.length === items.length,
  };

  return {
    id: order.id,
    order_number: order.order_number,
    created_at: order.created_at,
    order_status: order.order_status,
    payment_status: order.payment_status,
    fulfillment_type: order.fulfillment_type,
    payment_method: order.payment_method,
    subtotal: Number(order.subtotal),
    discount_total: Number(order.discount_total),
    total: Number(order.total),
    currency: order.currency,
    notes: order.notes,
    internal_notes: order.internal_notes,
    guest_name: order.guest_name,
    guest_phone: order.guest_phone,
    guest_email: order.guest_email,
    customer_id: order.customer_id,
    customer_name: order.customers?.profiles?.full_name ?? null,
    customer_phone: order.customers?.profiles?.phone ?? null,
    delivery_snapshot: order.delivery_snapshot,
    courierDispatch: courierDispatchResult.data ?? null,
    physicalFulfilment: {
      status: fulfilmentTaskResult.data?.status ?? "pending",
      picked_by: fulfilmentTaskResult.data?.picked_by ?? null,
      picked_by_name: staffNames.get(fulfilmentTaskResult.data?.picked_by) ?? null,
      picked_at: fulfilmentTaskResult.data?.picked_at ?? null,
      packed_by: fulfilmentTaskResult.data?.packed_by ?? null,
      packed_by_name: staffNames.get(fulfilmentTaskResult.data?.packed_by) ?? null,
      packed_at: fulfilmentTaskResult.data?.packed_at ?? null,
      checks: fulfilmentChecks.map((check: any) => ({
        ...check,
        picked_by_name: staffNames.get(check.picked_by) ?? null,
        inspected_by_name: staffNames.get(check.inspected_by) ?? null,
      })),
    },
    stockAllocation,
    items,
    statusHistory: history ?? [],
    paymentHistory: paymentHistoryResult.data ?? [],
    paymentTransactions: transactionsResult.data ?? [],
  };
}


export interface AdminCourierQueueItem {
  order_id: string;
  order_number: string;
  created_at: string;
  order_status: string;
  customer_name: string;
  customer_phone: string | null;
  provider: string;
  other_name: string | null;
  delivery_mode: string;
  destination_city: string | null;
  destination_district: string | null;
  dispatch_status: string;
  tracking_reference: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  updated_at: string | null;
}

export async function listAdminCourierQueue(): Promise<AdminCourierQueueItem[]> {
  const supabase = createClient();
  const { data: orders, error: ordersError } = await (supabase.from("orders") as any)
    .select("id, order_number, created_at, order_status, guest_name, guest_phone, delivery_snapshot")
    .eq("fulfillment_type", "delivery")
    .order("created_at", { ascending: false })
    .limit(100);

  if (ordersError) {
    console.error("listAdminCourierQueue orders failed:", ordersError.message);
    throw new Error("Could not load courier orders. Please refresh and try again.");
  }

  const courierOrders = (orders ?? []).filter((order: any) => Boolean(order.delivery_snapshot?.courier?.provider));
  if (courierOrders.length === 0) return [];

  const ids = courierOrders.map((order: any) => order.id);
  const { data: dispatches, error: dispatchError } = await (supabase.from("order_courier_dispatches") as any)
    .select("order_id, dispatch_status, tracking_reference, dispatched_at, delivered_at, updated_at")
    .in("order_id", ids);

  if (dispatchError) {
    console.error("listAdminCourierQueue dispatches failed:", dispatchError.message);
    throw new Error("Could not load courier dispatch updates. Please refresh and try again.");
  }

  const byOrder = new Map((dispatches ?? []).map((row: any) => [row.order_id, row]));
  return courierOrders.map((order: any) => {
    const courier = order.delivery_snapshot.courier;
    const dispatch: any = byOrder.get(order.id);
    return {
      order_id: order.id,
      order_number: order.order_number,
      created_at: order.created_at,
      order_status: order.order_status,
      customer_name: order.delivery_snapshot.full_name ?? order.guest_name ?? "Customer details unavailable",
      customer_phone: order.delivery_snapshot.phone ?? order.guest_phone ?? null,
      provider: courier.provider,
      other_name: courier.other_name ?? null,
      delivery_mode: courier.delivery_mode,
      destination_city: courier.destination_city ?? order.delivery_snapshot.city ?? null,
      destination_district: courier.destination_district ?? order.delivery_snapshot.district ?? null,
      dispatch_status: dispatch?.dispatch_status ?? "ready_for_dispatch",
      tracking_reference: dispatch?.tracking_reference ?? null,
      dispatched_at: dispatch?.dispatched_at ?? null,
      delivered_at: dispatch?.delivered_at ?? null,
      updated_at: dispatch?.updated_at ?? null,
    };
  });
}
