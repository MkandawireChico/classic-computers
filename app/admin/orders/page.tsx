import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getAdminOrderOverview, listAdminOrders } from "@/lib/data/admin/orders";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";
import { formatMoney } from "@/lib/format/money";

const PAYMENT_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  unpaid: "warning",
  partial: "info",
  paid: "success",
  refunded: "neutral",
  partially_refunded: "neutral",
};

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  confirmed: "info",
  processing: "info",
  ready_for_pickup: "info",
  out_for_delivery: "info",
  completed: "success",
  cancelled: "danger",
  refunded: "neutral",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("orders.read");

  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const paymentStatus = typeof searchParams.payment === "string" ? searchParams.payment : undefined;
  const fulfillmentType = typeof searchParams.fulfillment === "string" ? searchParams.fulfillment : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const [result, overview] = await Promise.all([listAdminOrders({ query, status, paymentStatus, fulfillmentType, page, pageSize: 25 }), getAdminOrderOverview()]);
  const ageInDays = (createdAt: string) => Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000));
  const firstResult = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const lastResult = Math.min(result.page * result.pageSize, result.total);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Commerce · Order management"
        title="Orders"
        description="A clear view of customer purchases, payment progress and fulfilment."
        action={<Link href="/admin/courier" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 px-4 text-sm font-semibold text-brand-800 transition hover:border-brand-300 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Courier operations</Link>}
      />
      <section aria-label="Order overview" className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-navy-800 bg-white p-4 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">All orders</p><p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-navy-950">{overview.total.toLocaleString("en-MW")}</p><p className="mt-1 text-xs text-slate-500">Orders recorded</p></div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-amber-500 bg-white p-4 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Awaiting action</p><p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-navy-950">{overview.pending.toLocaleString("en-MW")}</p><p className="mt-1 text-xs text-slate-500">Pending confirmation</p></div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-blue-500 bg-white p-4 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">In progress</p><p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-navy-950">{overview.inProgress.toLocaleString("en-MW")}</p><p className="mt-1 text-xs text-slate-500">Being prepared or sent</p></div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-rose-500 bg-white p-4 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Payment due</p><p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-navy-950">{overview.paymentDue.toLocaleString("en-MW")}</p><p className="mt-1 text-xs text-slate-500">Unpaid or partial</p></div>
        <div className="rounded-2xl border border-surface-border border-t-[3px] border-t-emerald-500 bg-white p-4 shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Completed</p><p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-navy-950">{overview.completed.toLocaleString("en-MW")}</p><p className="mt-1 text-xs text-slate-500">Fulfilled orders</p></div>
      </section>

      <form className="mb-5 rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-5" method="get">
        <div className="mb-4"><h2 className="text-sm font-extrabold text-navy-950">Find an order</h2><p className="mt-1 text-xs text-slate-500">Search by order number or narrow the list by status and fulfilment.</p></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <input
          type="search"
          name="q"
          aria-label="Search by order number"
          maxLength={100}
          defaultValue={query}
          placeholder="Search order number…"
          className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        />
        <select name="status" aria-label="Filter orders by fulfilment status" defaultValue={status ?? ""} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <option value="">All statuses</option>
          {["pending", "confirmed", "processing", "ready_for_pickup", "out_for_delivery", "completed", "cancelled", "refunded"].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <select name="payment" aria-label="Filter orders by payment status" defaultValue={paymentStatus ?? ""} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <option value="">All payment statuses</option>
          {["unpaid", "paid", "partial", "partially_refunded", "refunded"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select name="fulfillment" aria-label="Filter orders by fulfilment method" defaultValue={fulfillmentType ?? ""} className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <option value="">Pickup + delivery</option>
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>
        <div className="flex items-center gap-2 sm:col-span-2 xl:col-span-1">
        <button type="submit" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Apply filters
        </button>
        <Link href="/admin/orders" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-surface-border px-4 text-sm font-semibold text-slate-600 transition hover:bg-surface-muted hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Clear
        </Link>
        </div>
        </div>
      </form>

      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-navy-950">Order register</p>
        <p className="text-xs tabular-nums text-slate-500">Showing {firstResult.toLocaleString("en-MW")}–{lastResult.toLocaleString("en-MW")} of {result.total.toLocaleString("en-MW")} orders</p>
      </div>

      <div className="space-y-3 md:hidden">
        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No orders match these filters.</div>
        ) : result.items.map((o) => (
          <Link key={o.id} href={`/admin/orders/${o.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all text-sm font-extrabold text-navy-950">{o.order_number}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{o.customer_name ?? o.guest_name ?? "Customer details unavailable"}</p>
              </div>
              <p className="shrink-0 text-sm font-extrabold tabular-nums text-slate-950">{formatMoney(o.total)}</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_VARIANT[o.order_status] ?? "neutral"}>{o.order_status.replace(/_/g, " ")}</Badge>
              <Badge variant={PAYMENT_VARIANT[o.payment_status] ?? "neutral"}>{o.payment_status}</Badge>
              <span className="text-xs capitalize text-slate-500">{o.fulfillment_type}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">{new Date(o.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })} · {ageInDays(o.created_at)}d old</p>
              <p className="text-xs font-semibold tabular-nums text-slate-700">
                {o.outstanding_balance === null
                  ? "Legacy balance needs review"
                  : o.outstanding_balance > 0
                    ? `Due ${formatMoney(o.outstanding_balance)}`
                    : "No balance due"}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-brand-700">
              <span>Open order record</span><span aria-hidden="true">→</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm md:block">
        <table aria-label="Orders and payment status" className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="p-3">Order</th>
              <th scope="col" className="p-3">Customer</th>
              <th scope="col" className="p-3">Total</th>
              <th scope="col" className="p-3">Status</th>
              <th scope="col" className="p-3">Payment</th>
              <th scope="col" className="p-3">Balance</th>
              <th scope="col" className="p-3">Fulfilment</th>
              <th scope="col" className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-slate-500">
                  No orders found.
                </td>
              </tr>
            ) : (
              result.items.map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-blue-50/40">
                  <td className="p-3">
                    <Link href={`/admin/orders/${o.id}`} className="rounded-sm font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      {o.order_number}
                    </Link>
                    <p className="mt-1 text-[11px] text-slate-500">{ageInDays(o.created_at)} days since order</p>
                    <p className="text-xs text-slate-400">
                      {new Date(o.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}
                    </p>
                  </td>
                  <td className="p-3 text-slate-700">{o.customer_name ?? o.guest_name ?? "—"}</td>
                  <td className="p-3 text-slate-900">{formatMoney(o.total)}</td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[o.order_status] ?? "neutral"}>{o.order_status.replace(/_/g, " ")}</Badge>
                  </td>
                  <td className="p-3"><Badge variant={PAYMENT_VARIANT[o.payment_status] ?? "neutral"}>{o.payment_status}</Badge></td>
                  <td className="p-3 text-xs font-semibold tabular-nums text-slate-700">
                    {o.outstanding_balance === null ? "Review legacy record" : o.outstanding_balance > 0 ? formatMoney(o.outstanding_balance) : "Settled"}
                  </td>
                  <td className="p-3 text-slate-600 capitalize">{o.fulfillment_type}</td>
                  <td className="p-3 text-right"><Link href={`/admin/orders/${o.id}`} className="inline-flex min-h-9 items-center rounded-lg border border-brand-200 px-3 text-xs font-bold text-brand-800 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">View order <span className="ml-2" aria-hidden="true">→</span></Link></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/orders" searchParams={searchParams} />
    </div>
  );
}
