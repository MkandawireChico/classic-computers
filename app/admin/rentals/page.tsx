import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getAdminRentalOverview, listAdminRentals } from "@/lib/data/admin/rentals";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  requested: "warning",
  approved: "info",
  ready: "info",
  active: "info",
  returned: "success",
  overdue: "danger",
  damaged: "danger",
  lost: "danger",
  cancelled: "neutral",
};

export default async function AdminRentalsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("rentals.read");
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const [result, overview] = await Promise.all([
    listAdminRentals({ status, page, pageSize: 25 }),
    getAdminRentalOverview(),
  ]);

  return (
    <div>
      <AdminPageHeader eyebrow="Operations · Equipment hire" title="Rentals" description="Manage booking requests, active rentals, returns and exceptions." />

      <section aria-label="Rental operations overview" className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "New requests", value: overview.requested, detail: "Awaiting staff review", tone: "text-amber-700" },
          { label: "Active rentals", value: overview.active, detail: "Equipment currently on hire", tone: "text-blue-700" },
          { label: "Overdue", value: overview.overdue, detail: "Past the agreed return date", tone: "text-rose-700" },
          { label: "Returns due soon", value: overview.returnsDueSoon, detail: "Active rentals due within 3 days", tone: "text-emerald-700" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
            <p className={"mt-2 text-2xl font-bold tabular-nums " + metric.tone}>{metric.value.toLocaleString("en-MW")}</p>
            <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
          </div>
        ))}
      </section>

      <form className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-surface-border bg-white p-3 shadow-sm sm:p-4" method="get" aria-label="Filter rental bookings">
        <label htmlFor="rental-status-filter" className="sr-only">Filter rentals by status</label>
        <select id="rental-status-filter" name="status" defaultValue={status ?? ""} className="min-h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <option value="">All statuses</option>
          {["requested", "approved", "ready", "active", "returned", "overdue", "damaged", "lost", "cancelled"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button type="submit" className="min-h-10 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Filter
        </button>
      </form>

      <div aria-label="Rental booking results" className="space-y-3 md:hidden">
        {result.items.length === 0 ? (
          <div role="status" className="rounded-2xl border border-surface-border bg-white p-6 text-center text-sm text-slate-500">No rentals found.</div>
        ) : result.items.map((r) => (
          <Link key={r.id} href={`/admin/rentals/${r.id}`} className="block rounded-2xl border border-surface-border bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-semibold text-slate-950">{r.product_name ?? "Rental booking"}</p>
                <p className="mt-1 break-words text-sm text-slate-600">{r.customer_name ?? r.guest_name ?? "Customer not recorded"}</p>
              </div>
              <Badge variant={STATUS_VARIANT[r.status] ?? "neutral"} className="max-w-full shrink-0 whitespace-normal break-words">{r.status}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>{r.start_date} to {r.end_date} · Qty {r.quantity}</span>
              <span className="font-semibold text-brand-700">Open booking →</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm md:block">
        <table aria-label="Rental booking results" className="w-full min-w-[600px] text-sm">
          <thead className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="p-3">Product</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Dates</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500">
                  No rentals found.
                </td>
              </tr>
            ) : (
              result.items.map((r) => (
                <tr key={r.id} className="hover:bg-surface-muted">
                  <td className="p-3">
                    <Link href={`/admin/rentals/${r.id}`} className="rounded-sm font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      {r.product_name ?? "Rental"}
                    </Link>
                  </td>
                  <td className="p-3 text-slate-700">{r.customer_name ?? r.guest_name ?? "—"}</td>
                  <td className="p-3 text-slate-600">
                    <span>{r.start_date} – {r.end_date}</span> (×{r.quantity})
                  </td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{r.status}</Badge>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/rentals" searchParams={searchParams} />
    </div>
  );
}
