import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getSupplierReconciliationWorkspace} from "@/lib/data/admin/supplier-reconciliations";
import {SupplierReconciliationManager} from "@/components/admin/supplier-reconciliation-manager";

export default async function SupplierReconciliationsPage(){
 await requirePermission("suppliers.finance.read");
 const [data,permissions]=await Promise.all([getSupplierReconciliationWorkspace(),getMyPermissions()]);
 return <div className="space-y-5">
  <AdminPageHeader eyebrow="Commerce · Procurement · Finance" title="Supplier reconciliations" description="Compare supplier statements with accounts payable, match supporting documents and approve reconciliations independently."/>
  <SupplierReconciliationManager suppliers={data.suppliers} reconciliations={data.reconciliations} candidates={data.candidates} threeWay={data.threeWay} canManage={permissions.has("suppliers.finance.manage")} canApprove={permissions.has("suppliers.finance.approve")}/>
 </div>;
}
