import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

export type ServiceResult = { success: true } | { success: false; error: string };

const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_pickup", "out_for_delivery", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  out_for_delivery: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  refunded: [],
};

const statusSchema = z.object({
  orderId: z.string().uuid(),
  newStatus: z.enum(["pending", "confirmed", "processing", "ready_for_pickup", "out_for_delivery", "completed", "cancelled"]),
});

async function guard(): Promise<ServiceResult | null> {
  try {
    await requirePermission("orders.write");
    return null;
  } catch (e) {
    if (e instanceof AuthorizationError) return { success: false, error: "You don't have permission to update orders." };
    throw e;
  }
}

export async function updateOrderStatus(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid status." };
  const { orderId, newStatus } = parsed.data;
  const supabase = createClient();
  const { data: order, error: lookupError } = await (supabase.from("orders") as any)
    .select("order_status, fulfillment_type, payment_status").eq("id", orderId).maybeSingle();
  if (lookupError) {
    console.error("Order status lookup failed:", lookupError.message);
    return { success: false, error: "Could not load the current order status." };
  }
  if (!order) return { success: false, error: "Order not found." };

  if (newStatus === "cancelled") {
    const { data: transactions, error: transactionError } = await supabase.from("order_payment_transactions")
      .select("transaction_type, amount").eq("order_id", orderId);
    if (transactionError) return { success: false, error: "Could not verify the order's payment position. Refresh and try again." };
    const ledger = transactions ?? [];
    const netReceived = ledger.reduce((total, transaction) => total + Number(transaction.amount) * (transaction.transaction_type === "refund" ? -1 : 1), 0);
    if ((ledger.length === 0 && order.payment_status !== "unpaid") || netReceived > 0) {
      return { success: false, error: "This order has recorded or unreconciled payments. Reconcile the payment and record any required refund before cancelling." };
    }
  }

  const allowed = ORDER_STATUS_TRANSITIONS[order.order_status] ?? [];
  const fulfillmentAllowed = newStatus === "ready_for_pickup" ? order.fulfillment_type === "pickup"
    : newStatus === "out_for_delivery" ? order.fulfillment_type === "delivery" : true;
  if (!allowed.includes(newStatus) || !fulfillmentAllowed) {
    return { success: false, error: `Cannot move this ${order.fulfillment_type} order from "${order.order_status}" to "${newStatus}".` };
  }
  const { data: updated, error } = await (supabase.from("orders") as any)
    .update({ order_status: newStatus }).eq("id", orderId).eq("order_status", order.order_status).select("id").maybeSingle();
  if (error) {
    console.error("Order status update failed:", { orderId, code: error.code, message: error.message });
    const message = error.message.toLowerCase();
    if (message.includes("payment position requires reconciliation")) return { success: false, error: "This historical order needs payment reconciliation before cancellation." };
    if (message.includes("verified funds remaining")) return { success: false, error: "This order still has verified funds. Record the required refund before cancellation." };
    if (message.includes("order inventory requires reconciliation")) return { success: false, error: "This order's stock records do not match its original items. Reconcile inventory before cancellation." };
    return { success: false, error: "Could not update order status. Check database permissions and try again." };
  }
  if (!updated) return { success: false, error: "Another staff member changed this order. Refresh the page and review its current status." };
  return { success: true };
}

export async function updateInternalNotes(orderId: string, internalNotes: string): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  if (!z.string().max(2000).safeParse(internalNotes).success || !z.string().uuid().safeParse(orderId).success) return { success: false, error: "Internal notes must be 2,000 characters or fewer." };
  const supabase = createClient();
  const { data: updated, error } = await (supabase.from("orders") as any).update({ internal_notes: internalNotes }).eq("id", orderId).select("id").maybeSingle();
  if (error) {
    console.error("Order internal notes update failed:", { orderId, code: error.code, message: error.message });
    return { success: false, error: "Could not update internal notes. Check database permissions and try again." };
  }
  if (!updated) return { success: false, error: "Order not found or no longer available for updates." };
  return { success: true };
}

const dispatchSchema = z.object({
  orderId: z.string().uuid(),
  dispatchStatus: z.enum(["ready_for_dispatch", "handed_to_courier", "in_transit", "delivered", "exception"]),
  trackingReference: z.string().trim().max(120).optional().default(""),
  customerUpdate: z.string().trim().max(500).optional().default(""),
});
const DISPATCH_TRANSITIONS: Record<string, string[]> = {
  ready_for_dispatch: ["handed_to_courier", "exception"],
  handed_to_courier: ["in_transit", "delivered", "exception"],
  in_transit: ["delivered", "exception"],
  exception: ["handed_to_courier", "in_transit"],
  delivered: [],
};

export async function saveCourierDispatch(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  const parsed = dispatchSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Enter a valid dispatch status, tracking reference and customer update." };
  const value = parsed.data;
  const supabase = createClient();

  const { data: order, error: orderError } = await (supabase.from("orders") as any)
    .select("fulfillment_type, delivery_snapshot").eq("id", value.orderId).maybeSingle();
  if (orderError || !order) return { success: false, error: "Could not find this order." };
  if (order.fulfillment_type !== "delivery" || !order.delivery_snapshot?.courier?.provider) {
    return { success: false, error: "Courier handoff is only available for orders placed with a courier." };
  }

  let { data: existing, error: existingError } = await (supabase.from("order_courier_dispatches") as any)
    .select("dispatch_status").eq("order_id", value.orderId).maybeSingle();
  if (existingError) {
    console.error("Courier dispatch lookup failed:", existingError.message);
    return { success: false, error: "Could not load the current courier handoff." };
  }
  if (!existing) {
    const { error: initialiseError } = await (supabase.from("order_courier_dispatches") as any)
      .upsert({ order_id: value.orderId, dispatch_status: "ready_for_dispatch" }, { onConflict: "order_id", ignoreDuplicates: true });
    if (initialiseError) {
      console.error("Courier dispatch initialisation failed:", initialiseError.message);
      return { success: false, error: "Could not initialise courier dispatch. Refresh and try again." };
    }
    const refreshed = await (supabase.from("order_courier_dispatches") as any)
      .select("dispatch_status").eq("order_id", value.orderId).maybeSingle();
    existing = refreshed.data;
    existingError = refreshed.error;
  }
  if (existingError || !existing) return { success: false, error: "Could not load the current courier handoff." };
  const current = existing.dispatch_status;
  if (value.dispatchStatus !== current && !(DISPATCH_TRANSITIONS[current] ?? []).includes(value.dispatchStatus)) {
    return { success: false, error: `Cannot move courier dispatch from "${current.replace(/_/g, " ")}" to "${value.dispatchStatus.replace(/_/g, " ")}".` };
  }
  const { data: updated, error } = await (supabase.from("order_courier_dispatches") as any)
    .update({
      dispatch_status: value.dispatchStatus,
      tracking_reference: value.trackingReference || null,
      customer_update: value.customerUpdate || null,
    })
    .eq("order_id", value.orderId)
    .select("order_id")
    .maybeSingle();
  if (error) {
    console.error("Courier dispatch save failed:", { orderId: value.orderId, code: error.code, message: error.message });
    return { success: false, error: "Could not save courier dispatch details. Refresh and try again." };
  }
  if (!updated) return { success: false, error: "Courier dispatch was not saved. Refresh the order and try again." };
  return { success: true };
}

const paymentTransactionSchema = z.object({
  orderId: z.string().uuid(),
  transactionType: z.enum(["payment", "refund"]),
  provider: z.string().trim().min(1).max(80),
  amount: z.number().positive().finite().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Amount must have no more than two decimal places."),
  currency: z.string().trim().length(3).default("MWK"),
  providerReference: z.string().trim().max(120).optional().or(z.literal("")),
  providerChecked: z.literal(true),
});

export async function recordPaymentTransaction(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  const parsed = paymentTransactionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Enter a valid transaction type, provider and amount." };
  const value = parsed.data;
  const supabase = createClient();
  const { error } = await (supabase.from("order_payment_transactions") as any).insert({
    order_id: value.orderId, transaction_type: value.transactionType, provider: value.provider,
    amount: value.amount, currency: value.currency.toUpperCase(), provider_reference: value.providerReference || null, provider_checked: value.providerChecked,
  });
  if (error) {
    console.error("recordPaymentTransaction failed:", { orderId: value.orderId, code: error.code, message: error.message });
    const message = error.message.toLowerCase();
    if (message.includes("exceeds the outstanding")) return { success: false, error: "This amount exceeds the remaining order balance." };
    if (message.includes("exceeds the verified amount")) return { success: false, error: "The refund exceeds the verified amount received." };
    if (message.includes("after a refund")) return { success: false, error: "This order has a recorded refund. Additional payments are disabled." };
    if (message.includes("duplicate key")) return { success: false, error: "This provider reference has already been recorded." };
    if (message.includes("permission")) return { success: false, error: "You do not have permission to record payment transactions." };
    return { success: false, error: "Could not record this transaction. Check the details and try again." };
  }
  return { success: true };
}


const fulfilmentItemSchema = z.object({
  orderItemId: z.string().uuid(),
  picked: z.boolean(),
  inspected: z.boolean(),
});

export async function saveOrderFulfilmentItemCheck(input: unknown): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  const parsed = fulfilmentItemSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Choose a valid picking and inspection status." };
  const supabase = createClient();
  const { error } = await (supabase.rpc as any)("save_order_fulfilment_item_check", {
    p_order_item_id: parsed.data.orderItemId,
    p_picked: parsed.data.picked,
    p_inspected: parsed.data.inspected,
  });
  if (error) {
    console.error("saveOrderFulfilmentItemCheck failed:", { code: error.code, message: error.message });
    return { success: false, error: error.message.includes("Packed orders are locked")
      ? "This order is already packed and its checklist is locked."
      : "Could not save the picking and inspection checklist. Refresh and try again." };
  }
  return { success: true };
}

export async function completeOrderPacking(orderId: string): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult;
  if (!z.string().uuid().safeParse(orderId).success) return { success: false, error: "Invalid order." };
  const supabase = createClient();
  const { error } = await (supabase.rpc as any)("complete_order_packing", { p_order_id: orderId });
  if (error) {
    console.error("completeOrderPacking failed:", { orderId, code: error.code, message: error.message });
    return { success: false, error: error.message.includes("Pick and inspect every")
      ? "Pick and inspect every order line before marking the parcel packed."
      : "Could not complete packing. Refresh the order and try again." };
  }
  return { success: true };
}
