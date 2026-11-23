import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getSupplierDocumentsWorkspace} from "@/lib/data/admin/supplier-documents";
import {SupplierDocumentsManager} from "@/components/admin/supplier-documents-manager";

export default async function SupplierDocumentsPage(){
 await requirePermission("suppliers.documents.read");
 const [data,permissions]=await Promise.all([getSupplierDocumentsWorkspace(),getMyPermissions()]);
 return <div className="space-y-5">
  <AdminPageHeader eyebrow="Commerce · Procurement · Records" title="Supplier documents" description="Keep supplier invoices, statements, delivery evidence and payment records in a private, auditable document register."/>
  <div className="grid gap-3 sm:grid-cols-3">
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Suppliers</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.suppliers.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Stored documents</p><p className="mt-1 text-2xl font-bold text-navy-950">{data.documents.length}</p></section>
   <section className="rounded-xl border border-surface-border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">Storage access</p><p className="mt-1 text-lg font-bold text-emerald-700">Private · Signed links</p></section>
  </div>
  <SupplierDocumentsManager suppliers={data.suppliers} records={data.recordOptions} documents={data.documents} canManage={permissions.has("suppliers.documents.manage")}/>
 </div>;
}
