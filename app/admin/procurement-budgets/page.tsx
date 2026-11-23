import {requirePermission,getMyPermissions} from "@/lib/auth/permissions";
import {AdminPageHeader} from "@/components/admin/admin-page-header";
import {getProcurementBudgetWorkspace} from "@/lib/data/admin/procurement-budgets";
import {ProcurementBudgetManager} from "@/components/admin/procurement-budget-manager";
export default async function ProcurementBudgetsPage(){
 await Promise.all([requirePermission("procurement.budgets.read"),requirePermission("procurement.orders.read")]);
 const permissions=await getMyPermissions();
 const workspace=await getProcurementBudgetWorkspace(permissions.has("inventory.read"));
 return <div className="space-y-6"><AdminPageHeader eyebrow="Commerce · Procurement" title="Procurement budgets" description="Set annual spending limits, review committed purchase orders and control approvals with an independent review step."/><ProcurementBudgetManager budgets={workspace.budgets} canManage={permissions.has("procurement.budgets.manage")} canApprove={permissions.has("procurement.budgets.approve")}/></div>;
}
