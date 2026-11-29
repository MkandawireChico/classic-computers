"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { receiveSupplierStockAction } from "@/app/admin/inventory/receiving-actions";

type InventoryOption = { id: string; label: string; sku: string; onHand: number; reserved: number };
type SupplierOption = { id: string; name: string };
type Line = { inventoryId: string; quantity: string; unitCost: string };

const fieldClass = "cc-form-control";

export function StockReceivingForm({ inventory, suppliers }: { inventory: InventoryOption[]; suppliers: SupplierOption[] }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState("");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [currency, setCurrency] = useState("MWK");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([{ inventoryId: "", quantity: "1", unitCost: "0" }]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmReceipt, setConfirmReceipt] = useState(false);
  const [pending, startTransition] = useTransition();

  const total = useMemo(() => lines.reduce((sum, line) => {
    const quantity = Number(line.quantity), cost = Number(line.unitCost);
    return sum + (Number.isFinite(quantity) && Number.isFinite(cost) ? quantity * cost : 0);
  }, 0), [lines]);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  }
  function addLine() {
    if (lines.length < 100) setLines((current) => [...current, { inventoryId: "", quantity: "1", unitCost: "0" }]);
  }
  function removeLine(index: number) {
    setLines((current) => current.filter((_, i) => i !== index));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setSuccess(null);
    const normalized = lines.map((line) => ({
      inventoryId: line.inventoryId,
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
    }));
    if (!supplierId) { setError("Select a supplier."); return; }
    if (normalized.some((line) => !line.inventoryId || !Number.isSafeInteger(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitCost) || line.unitCost < 0)) {
      setError("Choose an item and enter a positive whole quantity and a valid unit cost for every line."); return;
    }
    if (new Set(normalized.map((line) => line.inventoryId)).size !== normalized.length) {
      setError("Each inventory item must appear once. Combine quantities on the same line."); return;
    }
    setConfirmReceipt(true);
  }

  function confirmReceiptSubmission() {
    if (pending) return;
    const normalized = lines.map((line) => ({
      inventoryId: line.inventoryId,
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
    }));
    if (!supplierId || normalized.length === 0 || normalized.some((line) => !line.inventoryId || !Number.isSafeInteger(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitCost) || line.unitCost < 0) || new Set(normalized.map((line) => line.inventoryId)).size !== normalized.length) {
      setError("Review the supplier and every delivered item. Use a unique inventory item, a positive whole quantity and a valid unit cost.");
      setConfirmReceipt(false);
      return;
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      setError("Enter a valid three-letter currency code.");
      setConfirmReceipt(false);
      return;
    }
    setConfirmReceipt(false);
    setError(null);
    startTransition(async () => {
      try {
        const result = await receiveSupplierStockAction({
          supplierId, supplierInvoiceReference: invoiceRef, currencyCode: currency,
          notes, lines: normalized,
        });
        if (!result.success) { setError(result.error); return; }
        setSuccess("Goods received successfully. The receipt and inventory movements have been recorded.");
        setSupplierId(""); setInvoiceRef(""); setNotes("");
        setLines([{ inventoryId: "", quantity: "1", unitCost: "0" }]);
        router.refresh();
      } catch {
        setError("The stock receipt could not be posted. Refresh and check the inventory movement history before trying again.");
      }
    });
  }

  return (
    <form onSubmit={submit} aria-busy={pending} className="max-w-6xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <header className="border-b border-slate-200 pb-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Inventory control</p><h2 className="mt-1 text-lg font-bold text-navy-950">Receive supplier delivery</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Record the goods physically received, supplier reference and acquisition costs. Posting updates stock and creates permanent inventory movement records.</p></header>
      {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div> : null}
      {success ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div> : null}
      {confirmReceipt ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4" role="group" aria-label="Confirm goods receipt">
          <h3 className="text-sm font-bold text-amber-950">Post this goods-received note?</h3>
          <p className="mt-1 text-sm leading-5 text-amber-900">This records the delivered quantities, updates inventory and writes permanent stock movement history. Check the supplier, invoice reference, quantities and unit costs before confirming.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={pending} onClick={() => setConfirmReceipt(false)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Review receipt</button>
            <button type="button" disabled={pending} onClick={confirmReceiptSubmission} className="min-h-10 rounded-lg bg-amber-800 px-4 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-50">Confirm and post receipt</button>
          </div>
        </div>
      ) : null}
      <section className="cc-form-section space-y-4"><div><h3 className="font-bold text-navy-950">Supplier and receipt details</h3><p className="mt-1 text-xs text-slate-500">Record the source document so the receipt remains traceable.</p></div><div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5"><span className="cc-form-label">Supplier <span className="text-rose-600">*</span></span>
          <select required disabled={pending || confirmReceipt} value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={fieldClass}><option value="">Select supplier</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label className="space-y-1.5"><span className="cc-form-label">Supplier invoice or delivery note</span>
          <input disabled={pending || confirmReceipt} value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} maxLength={120} className={fieldClass} placeholder="Supplier invoice / delivery note number" />
        </label>
        <label className="space-y-1.5"><span className="cc-form-label">Currency</span>
          <input required disabled={pending || confirmReceipt} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3))} maxLength={3} minLength={3} className={fieldClass} aria-describedby="receipt-currency-help" />
          <span id="receipt-currency-help" className="text-xs text-slate-500">Three-letter currency code. Default is MWK.</span>
        </label>
        <label className="space-y-1.5"><span className="cc-form-label">Receipt notes</span>
          <input disabled={pending || confirmReceipt} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} className={fieldClass} placeholder="Optional delivery or condition notes" />
        </label>
      </div></section>

      <section className="cc-form-section space-y-3" aria-labelledby="receipt-lines-heading">
        <div className="flex items-center justify-between gap-3"><div><h2 id="receipt-lines-heading" className="font-bold text-navy-950">Delivered items</h2><p className="mt-1 text-sm text-slate-600">Select each inventory record once. Enter the quantity physically received and its supplier unit cost.</p></div>
          <button type="button" onClick={addLine} disabled={pending || confirmReceipt || lines.length >= 100} className="min-h-10 rounded-lg border border-surface-border px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50">Add item +</button>
        </div>
        {lines.map((line, index) => {
          const selected = inventory.find((item) => item.id === line.inventoryId);
          return <div key={index} className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 sm:grid-cols-[minmax(0,2fr)_minmax(90px,0.7fr)_minmax(120px,1fr)_auto] sm:items-end">
            <label className="space-y-1"><span className="cc-form-label">Product or variant</span>
              <select required disabled={pending || confirmReceipt} value={line.inventoryId} onChange={(e) => updateLine(index, { inventoryId: e.target.value })} className={fieldClass}><option value="">Select inventory item</option>{inventory.map((item) => <option key={item.id} value={item.id}>{item.label} (on hand: {item.onHand})</option>)}</select>
              {selected ? <span className="block text-xs text-slate-500">SKU: {selected.sku || "Not recorded"} · Reserved: {selected.reserved}</span> : null}
            </label>
            <label className="space-y-1"><span className="cc-form-label">Quantity received</span><input required disabled={pending || confirmReceipt} type="number" min="1" step="1" max="2147483647" value={line.quantity} onChange={(e) => updateLine(index, { quantity: e.target.value })} className={fieldClass} /></label>
            <label className="space-y-1"><span className="cc-form-label">Unit cost ({currency})</span><input required disabled={pending || confirmReceipt} type="number" min="0" step="0.01" value={line.unitCost} onChange={(e) => updateLine(index, { unitCost: e.target.value })} className={fieldClass} /></label>
            <button type="button" disabled={pending || confirmReceipt || lines.length === 1} onClick={() => removeLine(index)} aria-label={`Remove item ${index + 1}`} className="min-h-11 rounded-lg border border-surface-border px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40">Remove</button>
          </div>;
        })}
      </section>

      <div className="cc-form-submit-bar flex flex-col gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Estimated receipt value</p><p className="text-2xl font-bold tabular-nums text-navy-950">{currency} {total.toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p><p className="mt-1 text-xs text-slate-500">{lines.length} receipt line(s) · Inventory changes only after posting</p></div>
        <button type="submit" disabled={pending || suppliers.length === 0 || inventory.length === 0} aria-busy={pending} className="min-h-12 rounded-xl bg-brand-700 px-6 text-sm font-bold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Posting receipt…" : "Post goods received"}</button>
      </div>
      {suppliers.length === 0 ? <p className="text-sm text-amber-700">Add an active supplier before recording a delivery.</p> : null}
      {inventory.length === 0 ? <p className="text-sm text-amber-700">No inventory records are available to receive.</p> : null}
    </form>
  );
}
