import { getCurrentUser } from "@/lib/auth/current-user";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AccountPageHeader } from "@/components/storefront/account-page-header";
import { formatMoney } from "@/lib/format/money";

export default async function AccountInvoicesPage() {
  const [supabase, user] = [createClient(), await getCurrentUser()];
  if (!user) redirect("/sign-in");
  const { data: invoices, error } = await ((supabase as any).from("business_documents") as any)
    .select("id,document_number,source_type,status,grand_total,created_at")
    .eq("document_type", "invoice")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  const invoiceIds = (invoices ?? []).map((invoice: any) => invoice.id);
  const transactionResult = invoiceIds.length
    ? await ((supabase as any).from("business_document_transactions") as any)
        .select("document_id,transaction_type,amount")
        .in("document_id", invoiceIds)
    : { data: [], error: null };

  const paymentTotals = new Map<string, { paid: number; refunded: number }>();
  for (const transaction of transactionResult.data ?? []) {
    const current = paymentTotals.get(transaction.document_id) ?? { paid: 0, refunded: 0 };
    if (transaction.transaction_type === "payment") current.paid += Number(transaction.amount);
    if (transaction.transaction_type === "refund") current.refunded += Number(transaction.amount);
    paymentTotals.set(transaction.document_id, current);
  }

  return (
    <div className="space-y-5">
      <AccountPageHeader eyebrow="My documents" title="Invoices" description="View invoices issued to your account and track payment balances." />
      {error || transactionResult.error ? <p role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Your invoice or payment information could not be loaded. Refresh the page to try again.</p> : null}
      {!error && !transactionResult.error && !invoices?.length ? <div className="rounded-2xl border border-surface-border bg-white p-8 text-center"><h2 className="font-bold text-navy-950">No invoices yet</h2><p className="mt-2 text-sm text-navy-700">Invoices issued to your account will appear here.</p></div> : null}
      {!error && !transactionResult.error && invoices?.length ? (
        <div className="space-y-3">
          {invoices.map((invoice: any) => {
            const totals = paymentTotals.get(invoice.id) ?? { paid: 0, refunded: 0 };
            const netReceived = Math.max(0, totals.paid - totals.refunded);
            // Refunds are shown separately and do not erase an unpaid
            // portion of the invoice. Base the balance on verified payments.
            const outstanding = Math.max(0, Number(invoice.grand_total) - totals.paid);
            return (
              <Link key={invoice.id} href={`/account/invoices/${invoice.id}`} className="flex min-h-20 flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-border bg-white p-4 shadow-sm transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                <div className="min-w-0">
                  <p className="font-bold text-navy-950">Invoice #{invoice.document_number}</p>
                  <p className="mt-1 text-xs capitalize text-slate-500">{invoice.source_type} · {new Date(invoice.created_at).toLocaleDateString("en-GB", { timeZone: "Africa/Blantyre" })}</p>
                  <p className="mt-1 text-xs font-semibold capitalize text-navy-700">{invoice.status.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {[
                      outstanding > 0 ? `Outstanding: ${formatMoney(outstanding)}` : totals.paid > 0 ? "Payment verified in full" : "Payment not yet recorded",
                      totals.refunded > 0 ? `Refunded: ${formatMoney(totals.refunded)}` : null,
                    ].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums text-navy-950">{formatMoney(Number(invoice.grand_total))}</p>
                  <p className="mt-1 text-xs text-slate-500">Invoice total</p>
                </div>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
