import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getStockReceivingData } from "@/lib/data/admin/stock-receipts";

export default async function StockReceiptsPage() {
  await requirePermission("inventory.read");
  const { receipts } = await getStockReceivingData();
  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Commerce · Procurement" title="Goods-received history" description="Review the latest supplier receipts and the quantities and costs recorded at delivery." />
      <div className="flex gap-2"><Link href="/admin/inventory" className="inline-flex min-h-10 items-center rounded-lg border border-surface-border px-3 text-sm font-semibold text-slate-700">Inventory overview</Link><Link href="/admin/inventory/receiving" className="inline-flex min-h-10 items-center rounded-lg bg-brand-700 px-3 text-sm font-semibold text-white">Receive stock</Link></div>
      {receipts.length === 0 ? <div className="rounded-2xl border border-surface-border bg-white p-8 text-center"><h2 className="font-semibold text-navy-950">No goods-received notes yet</h2><p className="mt-1 text-sm text-slate-500">Posted supplier deliveries will appear here.</p></div> :
        <div className="space-y-3">{receipts.map((receipt: { id: string; receiptNumber: string; supplierName: string; supplierInvoiceReference: string | null; receivedAt: string; currencyCode: string; totalCost: number; lines: Array<{ id: string; productName: string; variantName: string | null; sku: string | null; quantity: number; unitCost: number; lineTotal: number }> }) => <article key={receipt.id} className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-surface-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-navy-950"><Link href={`/admin/inventory/receipts/${receipt.id}`} className="text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">{receipt.receiptNumber}</Link></h2><p className="mt-1 text-sm text-slate-600">{receipt.supplierName}{receipt.supplierInvoiceReference ? " · Supplier ref: " + receipt.supplierInvoiceReference : ""}</p><p className="mt-1 text-xs text-slate-500">{new Date(receipt.receivedAt).toLocaleString("en-MW", { timeZone: "Africa/Blantyre", dateStyle: "medium", timeStyle: "short" })}</p></div><p className="text-lg font-bold tabular-nums text-navy-950">{receipt.currencyCode} {Number(receipt.totalCost).toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="p-3">Item</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Unit cost</th><th className="p-3 text-right">Line total</th></tr></thead><tbody className="divide-y divide-surface-border">{receipt.lines.map((line) => <tr key={line.id}><td className="p-3"><p className="font-semibold text-navy-900">{line.productName}{line.variantName ? " · " + line.variantName : ""}</p><p className="text-xs text-slate-500">{line.sku}</p></td><td className="p-3 text-right tabular-nums">{line.quantity}</td><td className="p-3 text-right tabular-nums">{receipt.currencyCode} {Number(line.unitCost).toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td className="p-3 text-right font-semibold tabular-nums">{receipt.currencyCode} {Number(line.lineTotal).toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>)}</tbody></table></div>
        </article>)}</div>}
      <p className="text-xs text-slate-500">Showing the latest 25 receipts. Select a receipt number to view the full record, audit trail and printable document. Receipt records are immutable.</p>
    </div>
  );
}
