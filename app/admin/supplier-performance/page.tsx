import {requirePermission} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getSupplierPerformanceAnalytics} from "@/lib/data/admin/supplier-performance";

function percent(value:number){return value.toLocaleString("en-MW",{maximumFractionDigits:1})+"%";}
function days(value:number|null){return value===null?"Not enough data":value.toLocaleString("en-MW",{maximumFractionDigits:1})+" days";}
function money(value:number,currency:string){return currency+" "+value.toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2});}
export default async function SupplierPerformancePage(){
 await requirePermission("procurement.orders.read");
 const report=await getSupplierPerformanceAnalytics();
 const {totals}=report;
 return <div className="space-y-6">
 <AdminPageHeader eyebrow="Commerce · Procurement" title="Supplier performance" description="Compare supplier delivery completion, lead times, late deliveries, split shipments and procurement value."/>
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
 {[
  ["Purchase orders",totals.orders.toLocaleString("en-MW"),"Non-cancelled orders"],
  ["Completed orders",totals.completed.toLocaleString("en-MW"),percent(totals.completionRate)+" completion rate"],
  ["Average completion time",days(totals.averageDays),"From order creation to final recorded receipt"],
  ["Overdue open orders",totals.overdueOpen.toLocaleString("en-MW"),"Past expected delivery date"],
 ].map(([label,value,note])=><section key={label} className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-navy-950">{value}</p><p className="mt-1 text-xs text-slate-500">{note}</p></section>)}
 </div>
 <div className="grid gap-3 sm:grid-cols-3">
 <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-sm text-slate-500">Completed late</p><p className="mt-1 text-xl font-bold">{totals.lateCompleted}</p><p className="text-xs text-slate-500">Final receipt recorded after expected date</p></section>
 <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-sm text-slate-500">Open orders</p><p className="mt-1 text-xl font-bold">{totals.open}</p><p className="text-xs text-slate-500">Submitted, approved or partially received</p></section>
 <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-sm text-slate-500">Split deliveries</p><p className="mt-1 text-xl font-bold">{totals.splitDeliveries}</p><p className="text-xs text-slate-500">Orders received through multiple GRNs</p></section>
 </div>
 <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
 <div className="border-b border-surface-border p-4"><h2 className="font-bold text-navy-950">Supplier performance ranking</h2><p className="mt-1 text-xs text-slate-500">Ranked by completed-order rate across approved orders. Draft and submitted orders are excluded from delivery scoring. Separate rows preserve each supplier's currency.</p></div>
 {report.suppliers.length===0?<div className="p-8 text-center"><p className="font-semibold">No supplier performance data yet</p><p className="mt-1 text-sm text-slate-500">Create and receive purchase orders to build this report.</p></div>:
 <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-sm"><thead className="bg-surface-muted text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Supplier</th><th className="p-3 text-right">Orders</th><th className="p-3 text-right">Completed</th><th className="p-3 text-right">Completion</th><th className="p-3 text-right">Fill rate</th><th className="p-3 text-right">Avg. days</th><th className="p-3 text-right">Late</th><th className="p-3 text-right">Split deliveries</th><th className="p-3 text-right">Order value</th></tr></thead><tbody className="divide-y divide-surface-border">{report.suppliers.map((s:any,i:number)=><tr key={s.supplier+"-"+s.currency}><td className="p-3"><span className="mr-2 text-xs text-slate-400">#{i+1}</span><span className="font-semibold text-navy-950">{s.supplier}</span><span className="ml-2 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-slate-500">{s.currency}</span></td><td className="p-3 text-right tabular-nums">{s.orders}</td><td className="p-3 text-right tabular-nums">{s.completed}</td><td className="p-3 text-right tabular-nums">{percent(s.deliveryRate)}</td><td className="p-3 text-right tabular-nums">{percent(s.fillRate)}</td><td className="p-3 text-right tabular-nums">{days(s.averageDays)}</td><td className="p-3 text-right tabular-nums">{s.late} ({percent(s.lateRate)})</td><td className="p-3 text-right tabular-nums">{s.split} ({percent(s.splitRate)})</td><td className="p-3 text-right font-semibold tabular-nums">{money(s.spend,s.currency)}</td></tr>)}</tbody></table></div>}
 </section>
 <p className="text-xs text-slate-500">Metrics use purchase order and goods-received records currently stored in the system. Cancelled orders are excluded. Average completion time uses the final goods-received timestamp. Late delivery is measured against the expected delivery date. Delivery scoring includes approved, partially received and received orders. Draft and submitted orders do not affect supplier delivery rates. Order value represents the value ordered, not necessarily cash paid. Historical performance begins when purchase orders are first recorded in this system.</p>
 </div>;
}
