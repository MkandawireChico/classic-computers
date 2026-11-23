import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { getInventoryDetail, getInventoryMovements } from "@/lib/data/admin/inventory";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StockAdjustForm } from "@/components/admin/stock-adjust-form";
import { AdminDetailHeader } from "@/components/admin/admin-detail-header";

const REFERENCE_LABELS: Record<string, string> = {
  rental_booking: "Rental booking",
  rental_booking_compensation: "Rental reconciliation",
  repair_part: "Repair part",
  repair_part_return: "Repair part return",
  order: "Order",
  order_cancellation: "Order cancellation",
  manual: "Manual adjustment",
  manual_admin_adjustment: "Manual adjustment",
  variant_initial_stock: "Variant opening stock",
};

export default async function InventoryDetailPage({ params }: { params: { id: string } }) {
  await requirePermission("inventory.read");

  const [inventory, movements] = await Promise.all([
    getInventoryDetail(params.id),
    getInventoryMovements(params.id),
  ]);
  if (!inventory) notFound();

  return (
    <div className="space-y-6">
      <AdminDetailHeader
        eyebrow="Commerce · Stock control"
        title={inventory.products?.name ?? "Inventory item"}
        description={`${inventory.product_variants?.name ? inventory.product_variants.name + " · " : ""}${inventory.quantity_on_hand} units on hand, ${inventory.quantity_reserved} reserved, ${inventory.quantity_on_hand - inventory.quantity_reserved} available · ${inventory.status.replace(/_/g, " ")}. Review stock adjustments and movement history.`}
        backHref="/admin/inventory"
        backLabel="Back to inventory"
      />

      <Card>
        <CardHeader>
          <CardTitle>Adjust stock</CardTitle>
        </CardHeader>
        <StockAdjustForm inventoryId={inventory.id} />
        <p className="mt-2 text-xs text-gray-500">
          Every adjustment is recorded in the movement history below — there is no way to silently
          overwrite a quantity.
        </p>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stock reconciliation</CardTitle>
        </CardHeader>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={inventory.reconciliation.is_reconciled ? "success" : "danger"}>
              {inventory.reconciliation.is_reconciled ? "Reconciled" : "Discrepancy detected"}
            </Badge>
            <span className="text-xs text-gray-500">
              {inventory.reconciliation.movement_count} recorded movements
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-xs text-gray-500">Physical stock</p>
              <p className="text-lg font-semibold tabular-nums">{inventory.quantity_on_hand}</p>
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-xs text-gray-500">Net ledger movement</p>
              <p className="text-lg font-semibold tabular-nums">{inventory.reconciliation.ledger_quantity}</p>
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              <p className="text-xs text-gray-500">Unexplained difference</p>
              <p className={`text-lg font-semibold tabular-nums ${inventory.reconciliation.difference === 0 ? "text-status-success" : "text-status-danger"}`}>
                {inventory.reconciliation.difference > 0 ? "+" : ""}{inventory.reconciliation.difference}
              </p>
            </div>
          </div>
          {inventory.reconciliation.is_reconciled ? (
            <p role="status" className="text-sm text-status-success">
              The physical quantity matches the net quantity recorded in the complete movement ledger.
            </p>
          ) : (
            <p role="alert" className="text-sm text-status-danger">
              The physical quantity does not match the movement ledger. Review the opening balance and historical movements before making further adjustments. Do not correct the difference by editing the stock quantity directly.
            </p>
          )}
          {inventory.reconciliation.last_movement_at ? (
            <p className="text-xs text-gray-500">
              Latest movement: {new Date(inventory.reconciliation.last_movement_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
            </p>
          ) : (
            <p className="text-xs text-gray-500">
              No movement history exists. Any non-zero physical balance needs an auditable opening-stock entry.
            </p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Movement history</CardTitle>
        </CardHeader>
        {movements.length === 0 ? (
          <p role="status" className="text-sm text-gray-500">No stock movements have been recorded yet.</p>
        ) : (
          <div role="region" aria-label="Inventory movement history table" tabIndex={0} className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="p-2">Date</th>
                  <th scope="col" className="p-2">Type</th>
                  <th scope="col" className="p-2">Change</th>
                  <th scope="col" className="p-2">Reference</th>
                  <th scope="col" className="p-2">Recorded by</th>
                  <th scope="col" className="p-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {movements.map((m) => (
                  <tr key={m.id} className="transition-colors hover:bg-surface-muted">
                    <td className="p-2 text-gray-500">
                      {new Date(m.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                    </td>
                    <td className="p-2">
                      <Badge variant="neutral">{m.movement_type.replace(/_/g, " ")}</Badge>
                    </td>
                    <td className={`p-2 font-medium ${m.quantity_delta < 0 ? "text-status-danger" : "text-status-success"}`}>
                      {m.quantity_delta > 0 ? "+" : ""}
                      {m.quantity_delta}
                    </td>
                    <td className="p-2 text-gray-500">
                      <span className="block">{m.reference_type ? REFERENCE_LABELS[m.reference_type] ?? m.reference_type.replace(/_/g, " ") : "Manual adjustment"}</span>
                      {m.reference_id ? <span className="block max-w-[150px] break-all font-mono text-[10px]" title={m.reference_id}>{m.reference_id}</span> : null}
                    </td>
                    <td className="break-words p-2 text-gray-600">{m.actor_name ?? "Staff member"}</td>
                    <td className="max-w-[260px] whitespace-normal break-words p-2 text-gray-600">{m.note ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
