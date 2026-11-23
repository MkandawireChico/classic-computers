import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getSupplierLifecycleWorkspace} from "@/lib/data/admin/supplier-lifecycle";
import {SupplierLifecycleManager} from "@/components/admin/supplier-lifecycle-manager";

export default async function SupplierLifecyclePage(){
 await requirePermission("suppliers.compliance.read");
 const data=await getSupplierLifecycleWorkspace();
 return <div className="space-y-5">
  <AdminPageHeader eyebrow="Procurement · Governance" title="Supplier lifecycle" description="Manage supplier contracts, compliance evidence, renewal dates and procurement eligibility."/>
  <div className="grid gap-3 sm:grid-cols-3">
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Suppliers</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.suppliers.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Contracts</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.contracts.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Compliance checks</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.compliance.length}</p></section>
  </div>
  <SupplierLifecycleManager suppliers={data.suppliers} contracts={data.contracts} compliance={data.compliance} profiles={data.profiles} documents={data.documents} contractEvents={data.contractEvents} complianceEvents={data.complianceEvents} permissions={data.permissions}/>
 </div>;
}
