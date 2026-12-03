import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface PaymentRegisterTransaction {
  id: string;
  transaction_type: "payment" | "refund";
  provider: string;
  amount: number;
  currency: string;
  provider_reference: string | null;
  created_at: string;
}

export interface PaymentRegisterOrder {
  id: string;
  order_number: string;
  created_at: string;
  order_status: string;
  payment_status: string;
  payment_method: string;
  total: number;
  currency: string;
  customer_name: string;
  transactions: PaymentRegisterTransaction[];
  payments: number;
  refunds: number;
  net_received: number;
  outstanding: number | null;
  needs_reconciliation: boolean;
}

export interface PaymentRegisterFilters {
  query?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  page?: number;
  pageSize?: number;
}

type PaymentTransactionRow = {
  id: string;
  order_id: string;
  transaction_type: string;
  provider: string;
  amount: number | string;
  currency: string;
  provider_reference: string | null;
  created_at: string;
};

export async function listAdminPaymentRegister(
  filters: PaymentRegisterFilters
): Promise<{ items: PaymentRegisterOrder[]; total: number; page: number; pageSize: number }> {
  const supabase = createClient();
  const requestedPage = filters.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, 100_000)
    : 1;
  const requestedSize = filters.pageSize ?? 25;
  const limit = Number.isSafeInteger(requestedSize) && requestedSize > 0
    ? Math.min(requestedSize, 100)
    : 25;
  const rangeStart = (page - 1) * limit;
  const rangeEnd = rangeStart + limit - 1;

  let orderQuery = (supabase.from("orders") as any)
    .select(`
      id, order_number, created_at, order_status, payment_status, payment_method,
      total, currency, guest_name,
      customers ( profiles ( full_name ) )
    `, { count: "exact" })
    .order("created_at", { ascending: false });

  if (filters.paymentStatus && ["unpaid", "partial", "paid", "partially_refunded", "refunded"].includes(filters.paymentStatus)) {
    orderQuery = orderQuery.eq("payment_status", filters.paymentStatus);
  }
  if (filters.paymentMethod && ["pay_at_shop", "bank_transfer", "mobile_money"].includes(filters.paymentMethod)) {
    orderQuery = orderQuery.eq("payment_method", filters.paymentMethod);
  }
  const search = filters.query?.trim().slice(0, 100);
  if (search) orderQuery = orderQuery.ilike("order_number", `%${search}%`);

  const { data, error, count } = await orderQuery.range(rangeStart, rangeEnd);
  if (error) {
    console.error("listAdminPaymentRegister failed:", error.message);
    throw new Error("Could not load payment records. Please refresh and try again.");
  }

  const rows = data ?? [];
  const orderIds: string[] = rows.map((row: any) => row.id);
  const transactionResult = orderIds.length
    ? await supabase.from("order_payment_transactions")
        .select("id, order_id, transaction_type, provider, amount, currency, provider_reference, created_at")
        .in("order_id", orderIds)
    : { data: [] as PaymentTransactionRow[], error: null };

  if (transactionResult.error) {
    console.error("listAdminPaymentRegister transaction lookup failed:", transactionResult.error.message);
    throw new Error("Could not load payment transactions. Please refresh and try again.");
  }

  const transactionsByOrder = new Map<string, PaymentRegisterTransaction[]>();
  for (const transaction of (transactionResult.data ?? []) as PaymentTransactionRow[]) {
    if (transaction.transaction_type !== "payment" && transaction.transaction_type !== "refund") continue;
    const entry: PaymentRegisterTransaction = {
      id: transaction.id,
      transaction_type: transaction.transaction_type,
      provider: transaction.provider,
      amount: Number(transaction.amount),
      currency: transaction.currency,
      provider_reference: transaction.provider_reference,
      created_at: transaction.created_at,
    };
    const existing = transactionsByOrder.get(transaction.order_id) ?? [];
    existing.push(entry);
    transactionsByOrder.set(transaction.order_id, existing);
  }

  const items: PaymentRegisterOrder[] = rows.map((row: any) => {
    const transactions = (transactionsByOrder.get(row.id) ?? [])
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const payments = transactions
      .filter((transaction) => transaction.transaction_type === "payment")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const refunds = transactions
      .filter((transaction) => transaction.transaction_type === "refund")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const netReceived = payments - refunds;
    const legacy = transactions.length === 0 && row.payment_status !== "unpaid";
    const outstanding = legacy
      ? null
      : ["refunded", "partially_refunded"].includes(row.payment_status)
        ? 0
        : Math.max(Number(row.total) - netReceived, 0);

    return {
      id: row.id,
      order_number: row.order_number,
      created_at: row.created_at,
      order_status: row.order_status,
      payment_status: row.payment_status,
      payment_method: row.payment_method,
      total: Number(row.total),
      currency: row.currency,
      customer_name: row.customers?.profiles?.full_name ?? row.guest_name ?? "Guest customer",
      transactions,
      payments,
      refunds,
      net_received: netReceived,
      outstanding,
      needs_reconciliation: legacy,
    };
  });

  return { items, total: count ?? items.length, page, pageSize: limit };
}
