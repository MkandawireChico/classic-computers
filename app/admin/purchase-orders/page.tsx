import Link from "next/link";
import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getPurchaseOrderWorkspace} from "@/lib/data/admin/purchase-orders";
import {PurchaseOrderCreateForm} from "@/components/admin/purchase-order-create-form";
const statusLabel:Record<string,string>={draft:"Draft",submitted:"Awaiting approval",approved:"Approved",partially_received:"Partially received",received:"Received",cancelled:"Cancelled"};
export default async function PurchaseOrdersPage(){
 await Promise.all([requirePermission("procurement.orders.read"),requirePermission("inventory.read"),requirePermission("suppliers.read"),requirePermission("products.read")]);
 const [data,permissions]=await Promise.all([getPurchaseOrderWorkspace(),getMyPermissions()]);
 const canManage=permissions.has("procurement.orders.manage");
 return <div className="space-y-6">
 <AdminPageHeader eyebrow="Commerce · Procurement" title="Purchase orders" description="Create supplier orders, route them for approval and track deliveries against outstanding quantities."/>
 {canManage?<section className="space-y-3"><h2 className="text-lg font-bold text-navy-950">Create purchase order</h2><PurchaseOrderCreateForm suppliers={data.suppliers} inventory={data.inventory}/></section>:null}
 <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
 <div className="flex items-center justify-between border-b border-surface-border p-4"><h2 className="font-bold text-navy-950">Purchase order register</h2><span className="text-xs text-slate-500">{data.orders.length} orders</span></div>
 {data.orders.length===0?<div className="p-8 text-center"><p className="font-semibold">No purchase orders yet</p><p className="mt-1 text-sm text-slate-500">Create a draft to begin supplier procurement.</p></div>:
 <div className="divide-y divide-surface-border">{data.orders.map((o: { id: string; number: string; supplier: string; lineCount: number; received: number; ordered: number; expectedDate: string | null; status: string; currency: string; total: number })=><Link key={o.id} href={"/admin/purchase-orders/"+o.id} className="flex flex-col gap-3 p-4 hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-brand-700">{o.number}</p><p className="mt-1 text-sm font-semibold text-navy-950">{o.supplier}</p><p className="mt-1 text-xs text-slate-500">{o.lineCount} lines · {o.received} of {o.ordered} units received{o.expectedDate?" · Expected "+o.expectedDate:""}</p></div><div className="flex items-center gap-3 sm:text-right"><span className={"rounded-full px-2.5 py-1 text-xs font-bold "+(o.status==="received"?"bg-emerald-50 text-emerald-700":o.status==="cancelled"?"bg-slate-100 text-slate-600":"bg-amber-50 text-amber-800")}>{statusLabel[o.status]??o.status}</span><span className="font-bold tabular-nums text-navy-950">{o.currency} {o.total.toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2})}</span></div></Link>)}</div>}
 </section></div>;
}
