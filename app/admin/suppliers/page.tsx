import { requirePermission, getMyPermissions } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listSuppliers } from "@/lib/data/admin/suppliers";
import { SuppliersManager } from "@/components/admin/suppliers-manager";

export default async function AdminSuppliersPage() {
  await requirePermission("suppliers.read");
  const [suppliers, permissions] = await Promise.all([
    listSuppliers(),
    getMyPermissions(),
  ]);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Commerce · Procurement"
        title="Suppliers"
        description="Maintain supplier contacts and the records used for goods-received notes."
      />
      <SuppliersManager suppliers={suppliers} canWrite={permissions.has("suppliers.write")} />
    </div>
  );
}
