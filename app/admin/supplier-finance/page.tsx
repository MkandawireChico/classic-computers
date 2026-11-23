import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getSupplierFinanceWorkspace} from "@/lib/data/admin/supplier-finance";
import {SupplierFinanceManager} from "@/components/admin/supplier-finance-manager";

export default async function SupplierFinancePage(){
 await Promise.all([
  requirePermission("suppliers.finance.read"),
  requirePermission("suppliers.read"),
  requirePermission("inventory.read"),
 ]);
 const [data,permissions]=await Promise.all([getSupplierFinanceWorkspace(),getMyPermissions()]);
 const totalOutstanding=new Map<string,number>();
 for(const invoice of data.invoices){
  const key=invoice.currency_code;
  totalOutstanding.set(key,(totalOutstanding.get(key)??0)+Number(invoice.balance_due));
 }
 return <div className="space-y-5">
  <AdminPageHeader eyebrow="Commerce · Procurement · Finance" title="Supplier finance" description="Match supplier invoices to goods received, track accounts payable and record verified supplier payments."/>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Supplier invoices</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.invoices.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Unmatched goods received</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.unmatchedReceipts.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Outstanding invoices</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.invoices.filter(i=>Number(i.balance_due)>0).length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Payable balances</p><div className="mt-1 space-y-1">{Array.from(totalOutstanding.entries()).map(([currency,amount])=><p key={currency} className="text-lg font-bold tabular-nums text-navy-950">{currency} {amount.toLocaleString("en-MW",{minimumFractionDigits:2,maximumFractionDigits:2})}</p>)}{totalOutstanding.size===0?<p className="text-sm text-slate-500">No balances</p>:null}</div></section>
  </div>
  <SupplierFinanceManager suppliers={data.suppliers} receipts={data.unmatchedReceipts} invoices={data.invoices} canManage={permissions.has("suppliers.finance.manage")}/>
 </div>;
}
