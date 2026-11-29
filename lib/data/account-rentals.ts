import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getPublicStorageUrl } from "@/lib/storage";

export interface MyRentalListItem {
  id: string;
  status: string;
  start_date: string;
  end_date: string;
  quantity: number;
  created_at: string;
  product_name: string | null;
  total_charge: number | null;
  total_paid: number;
  total_refunded: number;
  outstanding_balance: number | null;
}

type RentalTransaction = { booking_id: string; transaction_type: string; amount: number | string };

async function getRentalPaymentTotals(supabase: ReturnType<typeof createClient>, bookingIds: string[]) {
  const totals = new Map<string, { paid: number; refunded: number }>();
  if (!bookingIds.length) return totals;
  const { data, error } = await (supabase.from("rental_payment_transactions") as any)
    .select("booking_id,transaction_type,amount")
    .in("booking_id", bookingIds);
  if (error) {
    console.error("Rental payment transactions failed:", error.message);
    throw new Error("Could not load rental payment information. Please refresh the page and try again.");
  }
  for (const transaction of (data ?? []) as RentalTransaction[]) {
    const current = totals.get(transaction.booking_id) ?? { paid: 0, refunded: 0 };
    if (transaction.transaction_type === "payment") current.paid += Number(transaction.amount);
    if (transaction.transaction_type === "refund") current.refunded += Number(transaction.amount);
    totals.set(transaction.booking_id, current);
  }
  return totals;
}

function paymentSummary(totalCharge: number | null, paid: number, refunded: number) {
  const netReceived = Math.max(0, paid - refunded);
  return {
    total_charge: totalCharge,
    total_paid: paid,
    total_refunded: refunded,
    outstanding_balance: refunded > 0 || totalCharge === null ? null : Math.max(0, totalCharge - netReceived),
  };
}

export async function getMyRentals(): Promise<MyRentalListItem[]> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return [];
  const { data, error } = await (supabase.from("rental_bookings") as any)
    .select("id, status, start_date, end_date, quantity, total_charge, created_at, rental_products ( products ( name ) )")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getMyRentals failed:", error.message);
    throw new Error("Could not load your rental bookings. Please refresh the page and try again.");
  }
  const rows = data ?? [];
  const totals = await getRentalPaymentTotals(supabase, rows.map((row: any) => row.id));
  return rows.map((row: any) => {
    const payment = totals.get(row.id) ?? { paid: 0, refunded: 0 };
    return {
      id: row.id,
      status: row.status,
      start_date: row.start_date,
      end_date: row.end_date,
      quantity: row.quantity,
      created_at: row.created_at,
      product_name: row.rental_products?.products?.name ?? null,
      ...paymentSummary(row.total_charge !== null ? Number(row.total_charge) : null, payment.paid, payment.refunded),
    };
  });
}

export interface MyRentalDetail extends MyRentalListItem {
  notes: string | null;
  daily_rate: number | null;
  deposit_amount: number | null;
  statusHistory: Array<{ from_status: string | null; to_status: string; created_at: string }>;
  image_url: string | null;
}

export async function getMyRentalById(id: string): Promise<MyRentalDetail | null> {
  const supabase = createClient();
  const user = await getCurrentUser();
  if (!user) return null;
  const { data: booking, error } = await (supabase.from("rental_bookings") as any)
    .select(`
      id, status, start_date, end_date, quantity, total_charge, notes, created_at,
      rental_products ( daily_rate, deposit_amount, products ( name, product_images(storage_path, alt_text, is_primary, display_order, variant_id) ) )
    `)
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) {
    console.error("getMyRentalById failed:", error.message);
    throw new Error("Could not load this rental. Please refresh the page and try again.");
  }
  if (!booking) return null;

  const [{ data: history, error: historyError }, totals] = await Promise.all([
    (supabase.from("rental_status_history") as any)
      .select("from_status, to_status, created_at")
      .eq("booking_id", id)
      .order("created_at", { ascending: true }),
    getRentalPaymentTotals(supabase, [id]),
  ]);
  if (historyError) {
    console.error("getMyRentalById history failed:", historyError.message);
    throw new Error("Could not load the rental status history. Please refresh the page and try again.");
  }

  const productImages = booking.rental_products?.products?.product_images ?? [];
  const primaryImage = productImages.find((image: any) => image.is_primary && image.variant_id === null)
    ?? productImages.find((image: any) => image.variant_id === null)
    ?? productImages.find((image: any) => image.is_primary)
    ?? productImages[0];
  const payment = totals.get(id) ?? { paid: 0, refunded: 0 };

  return {
    id: booking.id,
    status: booking.status,
    start_date: booking.start_date,
    end_date: booking.end_date,
    quantity: booking.quantity,
    created_at: booking.created_at,
    ...paymentSummary(booking.total_charge !== null ? Number(booking.total_charge) : null, payment.paid, payment.refunded),
    notes: booking.notes,
    daily_rate: booking.rental_products?.daily_rate != null ? Number(booking.rental_products.daily_rate) : null,
    deposit_amount: booking.rental_products?.deposit_amount != null ? Number(booking.rental_products.deposit_amount) : null,
    product_name: booking.rental_products?.products?.name ?? null,
    image_url: primaryImage ? getPublicStorageUrl("product-images", primaryImage.storage_path) : null,
    statusHistory: history ?? [],
  };
}
