import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { PrintReceiptButton } from "@/components/admin/print-receipt-button";
import { getStockReceiptDetail } from "@/lib/data/admin/stock-receipts";

function money(value: number, currency: string) {
  return `${currency} ${value.toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function StockReceiptDetailPage({ params }: { params: { id: string } }) {
  await requirePermission("inventory.read");
  const receipt = await getStockReceiptDetail(params.id);
  if (!receipt) notFound();

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <AdminPageHeader
          eyebrow="Commerce · Procurement · Receipt detail"
          title={receipt.receiptNumber}
          description="Complete supplier delivery record, item costs and linked inventory movements."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/admin/inventory/receipts" className="inline-flex min-h-11 items-center rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Back to receipt history</Link>
          <Link href="/admin/inventory" className="inline-flex min-h-11 items-center rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Inventory overview</Link>
          <PrintReceiptButton />
        </div>
      </div>

      <article className="receipt-print-area space-y-6 rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:p-7 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-3 border-b border-surface-border pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Classic Computers · Goods received</p>
            <h1 className="mt-2 text-2xl font-bold text-navy-950">{receipt.receiptNumber}</h1>
            <p className="mt-1 text-sm text-slate-500">Stock receipt record</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wide text-slate-500">Received date</p>
            <p className="mt-1 font-semibold text-navy-950">{new Date(receipt.receivedAt).toLocaleString("en-MW", { timeZone: "Africa/Blantyre", dateStyle: "long", timeStyle: "short" })}</p>
            <p className="mt-1 text-sm text-slate-600">Recorded by: {receipt.receiverName}</p>
          </div>
        </header>

        <section className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Supplier</h2>
            <p className="text-lg font-bold text-navy-950">{receipt.supplierName}</p>
            {receipt.supplier?.contact_name ? <p className="text-sm text-slate-700">Contact: {receipt.supplier.contact_name}</p> : null}
            {receipt.supplier?.phone ? <p className="text-sm text-slate-700">Phone: {receipt.supplier.phone}</p> : null}
            {receipt.supplier?.email ? <p className="text-sm text-slate-700">Email: {receipt.supplier.email}</p> : null}
            {receipt.supplier?.tax_reference ? <p className="text-sm text-slate-700">Tax reference: {receipt.supplier.tax_reference}</p> : null}
            {receipt.supplier?.address ? <p className="whitespace-pre-line text-sm text-slate-700">{receipt.supplier.address}</p> : null}
            {!receipt.supplier ? <p className="text-xs text-slate-500">Current supplier contact details are unavailable. The supplier name above is preserved on the receipt.</p> : null}
          </div>
          <div className="space-y-2 sm:text-right">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Delivery reference</h2>
            <p className="text-sm text-slate-700">Supplier invoice: <span className="font-semibold text-navy-950">{receipt.supplierInvoiceReference || "Not provided"}</span></p>
            <p className="text-sm text-slate-700">Receipt currency: <span className="font-semibold text-navy-950">{receipt.currencyCode}</span></p>
            {receipt.purchaseOrder ? <p className="text-sm text-slate-700">Purchase order: <Link href={"/admin/purchase-orders/"+receipt.purchaseOrder.id} className="font-semibold text-brand-700 hover:underline">{receipt.purchaseOrder.number}</Link></p> : null}
            <p className="text-sm text-slate-700">Receipt lines: <span className="font-semibold text-navy-950">{receipt.lines.length}</span></p>
            <p className="text-sm text-slate-700">Inventory movements: <span className="font-semibold text-navy-950">{receipt.movementCount}</span></p>
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-bold text-navy-950">Received items</h2>
          {receipt.lines.length === 0 ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">No receipt lines were returned. Verify the database record before relying on this document.</p> :
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-sm">
                <thead className="border-y border-surface-border bg-surface-muted text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="p-3">Product / variant</th><th className="p-3">SKU</th><th className="p-3 text-right">Quantity</th><th className="p-3 text-right">Unit cost</th><th className="p-3 text-right">Line total</th></tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {receipt.lines.map((line: { id: string; productName: string; variantName: string | null; sku: string | null; quantity: number; unitCost: number; lineTotal: number; inventoryId: string; movementId: string | null; movementQuantity: number | null; movementAt: string | null; movementNote: string | null }) => <tr key={line.id}>
                    <td className="p-3"><p className="font-semibold text-navy-950">{line.productName}</p>{line.variantName ? <p className="text-xs text-slate-500">{line.variantName}</p> : null}</td>
                    <td className="p-3 text-slate-600">{line.sku || "—"}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{line.quantity.toLocaleString("en-MW")}</td>
                    <td className="p-3 text-right tabular-nums">{money(line.unitCost, receipt.currencyCode)}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{money(line.lineTotal, receipt.currencyCode)}</td>
                  </tr>)}
                </tbody>
                <tfoot><tr><td colSpan={4} className="p-3 text-right font-bold text-navy-950">Receipt total</td><td className="p-3 text-right text-lg font-bold tabular-nums text-navy-950">{money(receipt.totalCost, receipt.currencyCode)}</td></tr></tfoot>
              </table>
            </div>}
        </section>

        {receipt.notes ? <section className="rounded-xl bg-surface-muted p-4"><h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Delivery notes</h2><p className="mt-2 whitespace-pre-line text-sm text-slate-700">{receipt.notes}</p></section> : null}

        <section className="space-y-3 border-t border-surface-border pt-5">
          <div><h2 className="font-bold text-navy-950">Inventory audit trail</h2><p className="mt-1 text-sm text-slate-500">Each receipt line should have one corresponding supplier-receipt movement.</p></div>
          {receipt.lines.map((line: { id: string; productName: string; variantName: string | null; sku: string | null; quantity: number; unitCost: number; lineTotal: number; inventoryId: string; movementId: string | null; movementQuantity: number | null; movementAt: string | null; movementNote: string | null }) => <div key={line.id} className="rounded-xl border border-surface-border p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div><p className="font-semibold text-navy-950">{line.productName}{line.variantName ? " · " + line.variantName : ""}</p><p className="text-xs text-slate-500">SKU: {line.sku || "Not recorded"} · Inventory ID: <span className="font-mono">{line.inventoryId}</span></p></div>
              <div className="sm:text-right">
                {line.movementId ? <><p className="text-sm font-semibold text-emerald-700">Movement recorded: +{line.movementQuantity}</p><p className="break-all font-mono text-[10px] text-slate-500">Movement ID: {line.movementId}</p><p className="text-xs text-slate-500">{line.movementAt ? new Date(line.movementAt).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" }) : ""}</p></> :
                  <p role="alert" className="text-sm font-semibold text-rose-700">No matching inventory movement found</p>}
              </div>
            </div>
            {line.movementNote ? <p className="mt-2 text-xs text-slate-500">{line.movementNote}</p> : null}
          </div>)}
        </section>

        <footer className="border-t border-surface-border pt-4 text-xs text-slate-500">
          This is an immutable goods-received record. Changes to physical stock must be recorded through a separate authorized inventory movement.
        </footer>
      </article>
      <style>{`
        @media print {
          @page { size: A4; margin: 14mm; }
          body { background: #fff !important; }
          .receipt-print-area { break-inside: auto; }
          .receipt-print-area tr, .receipt-print-area section { break-inside: avoid; }
          a { color: inherit !important; text-decoration: none !important; }
        }
      `}</style>
    </div>
  );
}
