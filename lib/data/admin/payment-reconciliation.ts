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

export async function listAdminPaymentRegister(filters: PaymentRegisterFilters): Promise<{ items: PaymentRegisterOrder[]; total: number; page: number; pageSize: number }> {
  const supabase = createClient();
  const requestedPage = filters.page ?? 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const pageSize = filters.pageSize ?? 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = (supabase.from("orders") as any).select(`
    id, order_number, created_at, order_status, payment_status, payment_method,
    total, currency, guest_name,
    customers ( profiles ( full_name ) ),
    order_payment_transactions ( id, transaction_type, provider, amount, currency, provider_reference, created_at )
  `, { count: "exact" }).order("created_at", { ascending: false });

  if (filters.paymentStatus && ["unpaid", "partial", "paid", "partially_refunded", "refunded"].includes(filters.paymentStatus)) {
    query = query.eq("payment_status", filters.paymentStatus);
  }
  if (filters.paymentMethod && ["pay_at_shop", "bank_transfer", "mobile_money"].includes(filters.paymentMethod)) {
    query = query.eq("payment_method", filters.paymentMethod);
  }
  const search = filters.query?.trim().slice(0, 100);
  if (search) query = query.ilike("order_number", `%${search}%`);

  const { data, error, count } = await query.range(from, to);
  if (error) {
    console.error("listAdminPaymentRegister failed:", error.message);
    throw new Error("Could not load payment records. Please refresh and try again.");
  }

  const items = (data ?? []).map((row: any) => {
    const transactions = (row.order_payment_transactions ?? []).map((transaction: any) => ({
      id: transaction.id,
      transaction_type: transaction.transaction_type,
      provider: transaction.provider,
      amount: Number(transaction.amount),
      currency: transaction.currency,
      provider_reference: transaction.provider_reference,
      created_at: transaction.created_at,
    })).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const payments = transactions.filter((transaction: any) => transaction.transaction_type === "payment").reduce((sum: number, transaction: any) => sum + transaction.amount, 0);
    const refunds = transactions.filter((transaction: any) => transaction.transaction_type === "refund").reduce((sum: number, transaction: any) => sum + transaction.amount, 0);
    const netReceived = payments - refunds;
    const legacy = transactions.length === 0 && row.payment_status !== "unpaid";
    const outstanding = legacy ? null : ["refunded", "partially_refunded"].includes(row.payment_status) ? 0 : Math.max(Number(row.total) - netReceived, 0);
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

  return { items, total: count ?? items.length, page, pageSize };
}
