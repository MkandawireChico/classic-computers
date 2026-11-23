import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getStockReceivingData } from "@/lib/data/admin/stock-receipts";
import { StockReceivingForm } from "@/components/admin/stock-receiving-form";

export default async function StockReceivingPage() {
  await requirePermission("inventory.write");
  const data = await getStockReceivingData();
  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Commerce · Procurement" title="Receive stock" description="Record supplier deliveries, capture unit costs and update inventory with an auditable goods-received note." />
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/inventory" className="inline-flex min-h-10 items-center rounded-lg border border-surface-border px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Inventory overview</Link>
        <Link href="/admin/inventory/receipts" className="inline-flex min-h-10 items-center rounded-lg border border-surface-border px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">Receipt history</Link>
      </div>
      <StockReceivingForm inventory={data.inventory} suppliers={data.suppliers} />
    </div>
  );
}
