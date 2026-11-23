import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getInventoryOverview, listInventory } from "@/lib/data/admin/inventory";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  in_stock: "success",
  low_stock: "warning",
  out_of_stock: "danger",
  discontinued: "neutral",
  coming_soon: "info",
};

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("inventory.read");

  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const [result, overview] = await Promise.all([
    listInventory({ query, status, page, pageSize: 30 }),
    getInventoryOverview(),
  ]);

  return (
    <div>
      <AdminPageHeader eyebrow="Commerce · Stock control" title="Inventory" description="Monitor stock availability, low-stock items and adjustment history." />
      <div className="mb-5 flex flex-wrap gap-2">
        <Link href="/admin/inventory/receiving" className="inline-flex min-h-10 items-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Receive stock</Link>
        <Link href="/admin/inventory/receipts" className="inline-flex min-h-10 items-center rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Goods-received history</Link>
      </div>

      <section aria-label="Inventory overview" className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-5">
        {[
          { label: "Inventory records", value: overview.totalRecords, detail: "Tracked stock entries", tone: "text-navy-950" },
          { label: "In stock", value: overview.inStock, detail: "Available stock records", tone: "text-emerald-700" },
          { label: "Low stock", value: overview.lowStock, detail: "Below reorder threshold", tone: "text-amber-700" },
          { label: "Out of stock", value: overview.outOfStock, detail: "No available units", tone: "text-rose-700" },
          { label: "Discontinued", value: overview.discontinued, detail: "No longer stocked", tone: "text-slate-600" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
            <p className={"mt-2 text-2xl font-bold tabular-nums " + metric.tone}>{metric.value.toLocaleString("en-MW")}</p>
            <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
          </div>
        ))}
      </section>

      <form className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-surface-border bg-white p-3 shadow-sm sm:p-4" method="get">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search product or SKU…"
          aria-label="Search inventory by product name or SKU"
          maxLength={100}
          className="min-h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none placeholder:text-slate-400 transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        />
        <select name="status" defaultValue={status ?? ""} aria-label="Filter inventory by stock status" className="min-h-10 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <option value="">All statuses</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
          <option value="discontinued">Discontinued</option>
          <option value="coming_soon">Coming soon</option>
        </select>
        <button type="submit" className="min-h-10 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Filter
        </button>
      </form>

      <div className="space-y-3 md:hidden">
        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-surface-border bg-white p-6 text-center text-sm text-slate-500">No inventory records found.</div>
        ) : result.items.map((row) => (
          <Link key={row.id} href={`/admin/inventory/${row.id}`} className="block rounded-2xl border border-surface-border bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-950">{row.product_name}</p>
                {row.variant_name ? <p className="mt-0.5 text-sm text-slate-600">{row.variant_name}</p> : null}
                <p className="mt-1 text-xs text-slate-500">SKU: {row.sku || "Not recorded"}</p>
              </div>
              <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{row.status.replace(/_/g, " ")}</Badge>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-600">Available: <strong className="text-slate-950">{row.quantity_available}</strong> · Reserved: {row.quantity_reserved} · On hand: {row.quantity_on_hand}</span>
              <span className="text-xs font-semibold text-brand-700">Adjust →</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm md:block">
        <table aria-label="Inventory stock levels" className="w-full min-w-[700px] text-sm">
          <thead className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="p-3">Product</th>
              <th scope="col" className="p-3">SKU</th>
              <th scope="col" className="p-3">On hand</th>
              <th scope="col" className="p-3">Reserved</th>
              <th scope="col" className="p-3">Available</th>
              <th scope="col" className="p-3">Threshold</th>
              <th scope="col" className="p-3">Status</th>
              <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-slate-500">
                  No inventory records found.
                </td>
              </tr>
            ) : (
              result.items.map((row) => (
                <tr key={row.id} className="hover:bg-surface-muted">
                  <td className="p-3">
                    <p className="font-medium text-navy-900">{row.product_name}</p>
                    {row.variant_name ? <p className="text-xs text-slate-500">{row.variant_name}</p> : null}
                  </td>
                  <td className="p-3 text-slate-600">{row.sku}</td>
                  <td className="p-3 text-navy-900">{row.quantity_on_hand}</td>
                  <td className="p-3 text-slate-600">{row.quantity_reserved}</td>
                  <td className="p-3 font-semibold text-navy-900">{row.quantity_available}</td>
                  <td className="p-3 text-slate-500">{row.low_stock_threshold}</td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{row.status.replace(/_/g, " ")}</Badge>
                  </td>
                  <td className="p-3">
                    <Link href={`/admin/inventory/${row.id}`} className="rounded-sm text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      Adjust / history
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/inventory" searchParams={searchParams} />
    </div>
  );
}
