import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAdminCourierQueue } from "@/lib/data/admin/orders";
import { Badge } from "@/components/ui/badge";

const STATUS_LABELS: Record<string, string> = {
  ready_for_dispatch: "Ready for dispatch",
  handed_to_courier: "Handed to courier",
  in_transit: "In transit",
  delivered: "Delivered",
  exception: "Delivery exception",
};
const STATUS_VARIANTS: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  ready_for_dispatch: "warning",
  handed_to_courier: "info",
  in_transit: "info",
  delivered: "success",
  exception: "danger",
};
const COURIERS: Record<string, string> = {
  cts: "CTS Courier", speed: "Speed Courier", malawi_posts: "Malawi Posts Corporation",
  ankolo: "Ankolo.com Courier", ampex: "Ampex Courier", g4s: "G4S Secure Logistics",
  kwezy: "Kwezy Courier", sososo: "SOSOSO Courier", nala: "Tam Tam / Nala Courier",
  smart_deliveries: "Smart Deliveries",
};

export default async function AdminCourierQueuePage() {
  await requirePermission("orders.read");
  const rows = await listAdminCourierQueue();
  const active = rows.filter((row) => row.dispatch_status !== "delivered");
  const exceptions = rows.filter((row) => row.dispatch_status === "exception");
  const delivered = rows.filter((row) => row.dispatch_status === "delivered");

  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Commerce · Fulfilment" title="Courier operations" description="Track courier orders from preparation through handoff and delivery." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Active courier orders" value={active.length} />
        <Summary label="Delivery exceptions" value={exceptions.length} />
        <Summary label="Delivered" value={delivered.length} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">Showing the latest 100 courier orders. Courier charges are paid directly to the courier and are not part of order totals.</p>
        <Link href="/admin/orders" className="text-sm font-semibold text-brand-700 hover:underline">Back to all orders</Link>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No courier orders found.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-surface-muted text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="p-3">Order / customer</th><th className="p-3">Courier</th><th className="p-3">Destination</th><th className="p-3">Collection</th><th className="p-3">Dispatch</th><th className="p-3">Tracking</th><th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {rows.map((row) => (
                <tr key={row.order_id} className="align-top hover:bg-surface-muted">
                  <td className="p-3">
                    <Link href={`/admin/orders/${row.order_id}`} className="font-semibold text-brand-700 hover:underline">{row.order_number}</Link>
                    <p className="mt-1 text-slate-800">{row.customer_name}</p>
                    {row.customer_phone ? <a href={`tel:${row.customer_phone}`} className="text-xs text-slate-500 hover:underline">{row.customer_phone}</a> : null}
                    <p className="mt-1 text-xs text-slate-400">{new Date(row.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}</p>
                  </td>
                  <td className="p-3 text-slate-800">{row.provider === "other" ? row.other_name : COURIERS[row.provider] ?? row.provider}</td>
                  <td className="p-3 text-slate-700">{[row.destination_city, row.destination_district].filter(Boolean).join(", ") || "Not recorded"}</td>
                  <td className="p-3 text-slate-700">{row.delivery_mode === "office_pickup" ? "Courier office" : "Home / business"}</td>
                  <td className="p-3"><Badge variant={STATUS_VARIANTS[row.dispatch_status] ?? "neutral"}>{STATUS_LABELS[row.dispatch_status] ?? row.dispatch_status}</Badge></td>
                  <td className="p-3 text-xs text-slate-600">{row.tracking_reference ?? "Not recorded"}</td>
                  <td className="p-3"><Link href={`/admin/orders/${row.order_id}`} className="font-semibold text-brand-700 hover:underline">{row.dispatch_status === "ready_for_dispatch" ? "Prepare handoff" : "Update progress"}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{value}</p></div>;
}
