import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { listAdminPaymentRegister } from "@/lib/data/admin/payment-reconciliation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => typeof value === "string" ? value : undefined;
const paymentTone: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  unpaid: "warning", partial: "info", paid: "success", partially_refunded: "info", refunded: "neutral",
};
const needsProviderReference = (provider: string, reference: string | null) => {\n  const name = provider.trim().toLowerCase();\n  const electronicProvider = name.includes("tnm") || name.includes("airtel") || name.includes("bank");\n  return electronicProvider && !reference?.trim();\n};\nconst orderTone: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning", confirmed: "info", processing: "info", ready_for_pickup: "info",
  out_for_delivery: "info", completed: "success", cancelled: "danger", refunded: "neutral",
};

export default async function AdminPaymentsPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("orders.read");
  const query = first(searchParams.q);
  const paymentStatus = first(searchParams.status);
  const paymentMethod = first(searchParams.method);
  const requestedPage = Number(first(searchParams.page) ?? "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = await listAdminPaymentRegister({ query, paymentStatus, paymentMethod, page, pageSize: 25 });

  const verifiedPayments = result.items.reduce((sum, order) => sum + order.payments, 0);
  const refunds = result.items.reduce((sum, order) => sum + order.refunds, 0);
  const unresolved = result.items.filter((order) => order.needs_reconciliation).length;\n  const missingReferences = result.items.reduce((count, order) => count + order.transactions.filter((transaction) => needsProviderReference(transaction.provider, transaction.provider_reference)).length, 0);\n  const exceptions = unresolved + missingReferences;
  const outstanding = result.items.reduce((sum, order) => sum + (order.outstanding ?? 0), 0);
  const start = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const end = Math.min(result.page * result.pageSize, result.total);
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (paymentStatus) params.set("status", paymentStatus);
  if (paymentMethod) params.set("method", paymentMethod);
  const previous = new URLSearchParams(params); previous.set("page", String(Math.max(1, page - 1)));
  const next = new URLSearchParams(params); next.set("page", String(page + 1));

  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Commerce · Finance operations" title="Payments & reconciliation"
        description="Review verified customer payments, refunds and balances. Every recorded transaction links back to its order." />
      <section aria-label="Payment register summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-emerald-500 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-500">Payments recorded</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy-950">{formatMoney(verifiedPayments)}</p>
          <p className="mt-1 text-xs text-slate-500">Current page · verified entries</p>
        </div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-rose-400 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-500">Refunds recorded</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy-950">{formatMoney(refunds)}</p>
          <p className="mt-1 text-xs text-slate-500">Current page · verified entries</p>
        </div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-amber-500 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-500">Needs reconciliation</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy-950">{unresolved}</p>
          <p className="mt-1 text-xs text-slate-500">Historical status without ledger entries</p>
        </div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-blue-500 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-500">Outstanding balances</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-navy-950">{formatMoney(outstanding)}</p>
          <p className="mt-1 text-xs text-slate-500">Known balances · current page</p>
        </div>
      </section>

      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm leading-6 text-blue-950">
        <p className="font-bold">How reconciliation works</p>
        <p className="mt-1">Only staff-verified entries count as received funds. Customer-submitted references do not count as confirmed payments. Exceptions flag historical payment statuses without ledger entries and electronic-provider transactions missing a reference. Cash-at-shop entries are not flagged for missing references. Open an order to review and correct a record.</p>
      </div>

      <form method="get" className="grid gap-3 rounded-2xl border border-surface-border bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1 text-xs font-bold text-slate-600">Search order
          <input name="q" defaultValue={query} placeholder="Order number" className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm font-normal text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
        </label>
        <label className="space-y-1 text-xs font-bold text-slate-600">Payment status
          <select name="status" defaultValue={paymentStatus ?? ""} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm font-normal text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <option value="">All payment statuses</option>
            <option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option><option value="partially_refunded">Partially refunded</option><option value="refunded">Refunded</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-bold text-slate-600">Payment method
          <select name="method" defaultValue={paymentMethod ?? ""} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm font-normal text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <option value="">All payment methods</option><option value="mobile_money">Mobile money</option><option value="bank_transfer">Bank transfer</option><option value="pay_at_shop">Pay at shop</option>
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Apply filters</button>
          <Link href="/admin/payments" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-surface-border px-4 text-sm font-semibold text-slate-600 hover:bg-surface-muted">Clear</Link>
        </div>
      </form>

      <section aria-label="Payment records">
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-navy-950">Payment register</h2>
          <p className="text-xs tabular-nums text-slate-500">Showing {start.toLocaleString("en-MW")}–{end.toLocaleString("en-MW")} of {result.total.toLocaleString("en-MW")} orders</p>
        </div>
        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-surface-border bg-white p-10 text-center">
            <h3 className="font-bold text-navy-950">No matching payment records</h3>
            <p className="mt-1 text-sm text-slate-500">Change the filters or clear the search.</p>
          </div>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {result.items.map((order) => (
                <article key={order.id} className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><Link href={`/admin/orders/${order.id}`} className="font-extrabold text-brand-700 hover:underline">{order.order_number}</Link><p className="mt-1 truncate text-xs text-slate-500">{order.customer_name}</p></div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-navy-950">{formatMoney(order.total)}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2"><Badge variant={paymentTone[order.payment_status] ?? "neutral"}>{order.payment_status.replace(/_/g, " ")}</Badge><Badge variant={orderTone[order.order_status] ?? "neutral"}>{order.order_status.replace(/_/g, " ")}</Badge></div>
                  <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                    <div><p className="text-slate-500">Verified received</p><p className="mt-1 font-bold text-emerald-700">{formatMoney(order.net_received)}</p></div>
                    <div><p className="text-slate-500">Outstanding</p><p className="mt-1 font-bold text-slate-900">{order.outstanding === null ? "Review required" : formatMoney(order.outstanding)}</p></div>
                  </div>
                  <div className="mt-3 space-y-2">
                    {order.needs_reconciliation ? <p className="text-xs font-semibold text-amber-800">Historical payment status needs reconciliation.</p> : null}
                    {order.transactions.slice(0, 3).map((transaction) => <div key={transaction.id} className="rounded-lg border border-surface-border bg-white px-3 py-2 text-xs"><div className="flex flex-wrap justify-between gap-2"><span className="font-semibold capitalize text-slate-700">{transaction.transaction_type} · {transaction.provider}</span><strong className={transaction.transaction_type === "refund" ? "text-rose-700" : "text-emerald-700"}>{formatMoney(transaction.amount)}</strong></div><p className="mt-1 break-all text-slate-500">{transaction.provider_reference ? `Ref: ${transaction.provider_reference}` : "No provider reference recorded"}</p><p className="mt-1 text-[11px] text-slate-400">{new Date(transaction.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</p></div>)}
                  </div>
                  <Link href={`/admin/orders/${order.id}`} className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-sm font-bold text-brand-800">Open payment record</Link>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm md:block">
              <table className="w-full min-w-[1180px] text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-wide text-slate-500"><tr><th className="p-3">Order / customer</th><th className="p-3">Method</th><th className="p-3">Order total</th><th className="p-3">Received</th><th className="p-3">Refunded</th><th className="p-3">Balance</th><th className="p-3">Ledger activity</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-surface-border">
                  {result.items.map((order) => <tr key={order.id} className="align-top transition-colors hover:bg-blue-50/40">
                    <td className="p-3"><Link href={`/admin/orders/${order.id}`} className="font-bold text-brand-700 hover:underline">{order.order_number}</Link><p className="mt-1 text-xs text-slate-500">{order.customer_name}</p><p className="mt-1 text-[11px] text-slate-400">{new Date(order.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}</p></td>
                    <td className="p-3 capitalize text-slate-600">{order.payment_method.replace(/_/g, " ")}</td>
                    <td className="p-3 font-semibold tabular-nums">{formatMoney(order.total)}</td>
                    <td className="p-3 font-semibold tabular-nums text-emerald-700">{formatMoney(order.net_received)}</td>
                    <td className="p-3 font-semibold tabular-nums text-rose-700">{formatMoney(order.refunds)}</td>
                    <td className="p-3 font-semibold tabular-nums">{order.outstanding === null ? <span className="text-amber-800">Review required</span> : formatMoney(order.outstanding)}</td>
                    <td className="p-3"><div className="min-w-[190px] space-y-1.5">{order.transactions.length === 0 ? <span className="text-xs text-slate-400">No ledger entries</span> : <><p className="text-[11px] font-semibold text-slate-500">{order.transactions.length} recorded {order.transactions.length === 1 ? "entry" : "entries"}</p>{order.transactions.slice(0, 2).map((transaction) => <div key={transaction.id} className="text-xs"><p className="font-semibold capitalize text-slate-700">{transaction.transaction_type} · {transaction.provider} · {formatMoney(transaction.amount)}</p><p className="max-w-[220px] truncate text-[11px] text-slate-500" title={transaction.provider_reference ?? undefined}>{transaction.provider_reference ? `Ref: ${transaction.provider_reference}` : "No reference"}</p>{needsProviderReference(transaction.provider, transaction.provider_reference) ? <p className="mt-0.5 text-[11px] font-semibold text-amber-800">Review: missing provider reference</p> : null}</div>)}</>}</div></td>
                    <td className="p-3"><Badge variant={paymentTone[order.payment_status] ?? "neutral"}>{order.payment_status.replace(/_/g, " ")}</Badge>{order.needs_reconciliation ? <p className="mt-1 text-[11px] font-semibold text-amber-800">Legacy record</p> : null}{order.transactions.some((transaction) => needsProviderReference(transaction.provider, transaction.provider_reference)) ? <p className="mt-1 text-[11px] font-semibold text-amber-800">Missing reference</p> : null}</td>
                    <td className="p-3 text-right"><Link href={`/admin/orders/${order.id}`} className="inline-flex min-h-9 items-center rounded-lg border border-surface-border px-3 text-xs font-bold text-brand-700 hover:bg-brand-50">Review</Link></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {result.total > result.pageSize ? (
        <nav aria-label="Payment register pagination" className="flex items-center justify-between gap-3">
          {page > 1 ? <Link href={`/admin/payments?${previous.toString()}`} className="inline-flex min-h-10 items-center rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-slate-700">Previous</Link> : <span />}
          <p className="text-xs text-slate-500">Page {result.page} of {Math.ceil(result.total / result.pageSize)}</p>
          {end < result.total ? <Link href={`/admin/payments?${next.toString()}`} className="inline-flex min-h-10 items-center rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-slate-700">Next</Link> : <span />}
        </nav>
      ) : null}
      <p className="text-xs leading-5 text-slate-500">Figures above summarize the displayed page only. This register does not connect to bank or mobile-money APIs. Staff must verify funds in the provider account before recording a transaction.</p>
    </div>
  );
}
