import Link from "next/link";
import { notFound } from "next/navigation";
import { getMyPermissions } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getProcurementAlerts, type ProcurementAlert } from "@/lib/data/admin/procurement-alerts";

const categoryLabel: Record<ProcurementAlert["category"], string> = {
  budget: "Budget control", delivery: "Supplier delivery", approval: "Approval queue", contract: "Contract renewal", compliance: "Compliance evidence",
};
const severityClass = {
  critical: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-surface-border bg-white text-slate-700",
};
function displayDate(value: string | null) {
  return value ? new Date(value + "T12:00:00").toLocaleDateString("en-MW", { dateStyle: "medium", timeZone: "Africa/Blantyre" }) : "Action required";
}
export default async function ProcurementAlertsPage() {
  const permissions = await getMyPermissions();
  const allowed = ["procurement.budgets.read", "procurement.orders.read", "suppliers.contracts.read", "suppliers.compliance.read"];
  if (!allowed.some(key => permissions.has(key))) notFound();
  const result = await getProcurementAlerts(permissions);
  return <div className="space-y-6">
    <AdminPageHeader eyebrow="Commerce · Procurement · Control" title="Procurement alerts" description={"Live operational alerts calculated from current procurement records. Last refreshed " + displayDate(result.asOf) + "."} />
    <div className="grid gap-3 sm:grid-cols-3">
      <section className="rounded-xl border border-red-200 bg-red-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-red-700">Critical</p><p className="mt-1 text-2xl font-bold text-red-900">{result.counts.critical}</p></section>
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Warnings</p><p className="mt-1 text-2xl font-bold text-amber-950">{result.counts.warning}</p></section>
      <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Information</p><p className="mt-1 text-2xl font-bold text-navy-950">{result.counts.info}</p></section>
    </div>
    {!result.budgetThresholdsAvailable && permissions.has("procurement.budgets.read") ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Monthly budget threshold alerts require both procurement budget and purchase order read access. Budget approval alerts are still shown.</p> : null}
    <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border p-4"><div><h2 className="font-bold text-navy-950">Current alerts</h2><p className="mt-1 text-xs text-slate-500">Thresholds: budget 75%, 90% and 100%; deliveries due within 7 days; contract and evidence expiry windows.</p></div><span className="text-xs text-slate-500">{result.alerts.length} alerts</span></div>
      {result.alerts.length === 0 ? <div className="p-10 text-center"><p className="font-semibold text-navy-950">No procurement alerts</p><p className="mt-1 text-sm text-slate-500">No threshold, delivery or supplier lifecycle alerts were found in the records you are permitted to view.</p></div> :
        <div className="divide-y divide-surface-border">{result.alerts.map(alert => <article key={alert.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={"rounded-full border px-2.5 py-1 text-[11px] font-bold " + severityClass[alert.severity]}>{alert.severity.toUpperCase()}</span><span className="text-xs font-semibold text-slate-500">{categoryLabel[alert.category]}</span></div><h3 className="mt-2 font-semibold text-navy-950">{alert.title}</h3><p className="mt-1 text-sm text-slate-600">{alert.detail}</p></div>
          <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end"><span className="text-xs text-slate-500">{displayDate(alert.date)}</span><Link href={alert.href} className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Review record <span aria-hidden="true">→</span></Link></div>
        </article>)}</div>}
    </section>
    <p className="text-xs text-slate-500">This page recalculates alerts when loaded. A daily scheduled job also sends deduplicated in-app notifications through the admin bell. Email and mobile push delivery are not included. Each alert source respects the signed-in staff member's existing permissions.</p>
  </div>;
}
