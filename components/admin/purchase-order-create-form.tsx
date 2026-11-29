"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPurchaseOrderAction } from "@/app/admin/purchase-orders/actions";

type Option = { id: string; name: string };
type Item = { id: string; label: string; sku: string };
type Line = { inventoryId: string; quantity: string; unitCost: string };

const fieldClass = "cc-form-control";

export function PurchaseOrderCreateForm({
  suppliers,
  inventory,
}: {
  suppliers: Option[];
  inventory: Item[];
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState("");
  const [currency, setCurrency] = useState("MWK");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([{ inventoryId: "", quantity: "1", unitCost: "0" }]);
  const [error, setError] = useState<string | null>(null);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [pending, startTransition] = useTransition();

  const total = useMemo(
    () => lines.reduce((sum, line) => {
      const quantity = Number(line.quantity);
      const unitCost = Number(line.unitCost);
      return sum + (Number.isFinite(quantity) && Number.isFinite(unitCost) ? quantity * unitCost : 0);
    }, 0),
    [lines],
  );

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, position) =>
      position === index ? { ...line, ...patch } : line,
    ));
  }

  function validate() {
    const clean = lines.map((line) => ({
      inventoryId: line.inventoryId,
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
    }));

    if (!supplierId) return { error: "Select the supplier for this purchase order." };
    if (!/^[A-Z]{3}$/.test(currency)) return { error: "Enter a valid three-letter currency code." };
    if (clean.length === 0 || clean.some((line) =>
      !line.inventoryId ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      !Number.isFinite(line.unitCost) ||
      line.unitCost < 0
    )) return { error: "Choose an inventory item and enter a positive whole quantity and valid unit cost on every line." };
    if (new Set(clean.map((line) => line.inventoryId)).size !== clean.length) {
      return { error: "Each inventory item must appear once. Combine quantities on the same line." };
    }
    return { clean };
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    const result = validate();
    if (result.error) {
      setError(result.error);
      return;
    }
    setConfirmCreate(true);
  }

  function createDraft() {
    if (pending) return;
    const result = validate();
    if (result.error || !result.clean) {
      setError(result.error ?? "Review the purchase order details.");
      setConfirmCreate(false);
      return;
    }

    setConfirmCreate(false);
    setError(null);
    startTransition(async () => {
      try {
        const response = await createPurchaseOrderAction({
          supplierId,
          currencyCode: currency,
          expectedDeliveryDate: date || null,
          notes: notes.trim(),
          lines: result.clean!,
        });
        if (!response.success) {
          setError(response.error);
          return;
        }
        router.push("/admin/purchase-orders/" + response.id);
        router.refresh();
      } catch {
        setError("The purchase order could not be created. Refresh and try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={pending} className="max-w-6xl space-y-6">
      {error ? (
        <div role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <section className="cc-form-section space-y-5">
        <div className="flex flex-col gap-1 border-b border-slate-200 pb-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Purchase order setup</p>
          <h2 className="text-lg font-bold text-navy-950">Supplier and delivery details</h2>
          <p className="max-w-2xl text-sm leading-6 text-slate-600">Choose who will supply the goods and record the expected delivery information. The order starts as a draft.</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <label className="space-y-1.5">
            <span className="cc-form-label">Supplier <span className="text-rose-600">*</span></span>
            <select required disabled={pending || confirmCreate} value={supplierId} onChange={(event) => setSupplierId(event.target.value)} className={fieldClass}>
              <option value="">Choose a supplier</option>
              {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
            </select>
            <span className="block text-xs text-slate-500">The supplier must already exist in supplier management.</span>
          </label>

          <label className="space-y-1.5">
            <span className="cc-form-label">Expected delivery date</span>
            <input type="date" disabled={pending || confirmCreate} value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} />
            <span className="block text-xs text-slate-500">Leave blank if the supplier has not confirmed a date.</span>
          </label>

          <label className="space-y-1.5">
            <span className="cc-form-label">Order currency</span>
            <input required minLength={3} maxLength={3} disabled={pending || confirmCreate} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3))} className={fieldClass} />
            <span className="block text-xs text-slate-500">Use a three-letter currency code. MWK is selected by default.</span>
          </label>

          <label className="space-y-1.5">
            <span className="cc-form-label">Internal notes</span>
            <input maxLength={1000} disabled={pending || confirmCreate} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional delivery or purchasing instructions" className={fieldClass} />
            <span className="block text-xs text-slate-500">Visible to staff managing this purchase order.</span>
          </label>
        </div>
      </section>

      <section className="cc-form-section space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Line items</p>
            <h2 className="mt-1 text-lg font-bold text-navy-950">Products to purchase</h2>
            <p className="mt-1 text-sm text-slate-600">Select each inventory record once. Quantities and unit costs form the draft order total.</p>
          </div>
          <button
            type="button"
            disabled={pending || confirmCreate || lines.length >= 100 || inventory.length === 0}
            onClick={() => setLines((current) => [...current, { inventoryId: "", quantity: "1", unitCost: "0" }])}
            className="min-h-10 shrink-0 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add another item
          </button>
        </div>

        {lines.map((line, index) => (
          <div key={index} className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-[minmax(0,2fr)_minmax(110px,0.7fr)_minmax(145px,1fr)_auto] md:items-end">
            <label className="min-w-0 space-y-1.5">
              <span className="cc-form-label">Product or variant <span className="text-rose-600">*</span></span>
              <select required disabled={pending || confirmCreate} value={line.inventoryId} onChange={(event) => updateLine(index, { inventoryId: event.target.value })} className={fieldClass}>
                <option value="">Select inventory item</option>
                {inventory.map((item) => <option key={item.id} value={item.id}>{item.label}{item.sku ? " · " + item.sku : ""}</option>)}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="cc-form-label">Quantity</span>
              <input required type="number" min="1" max="2147483647" step="1" disabled={pending || confirmCreate} value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} className={fieldClass} />
            </label>

            <label className="space-y-1.5">
              <span className="cc-form-label">Unit cost ({currency})</span>
              <input required type="number" min="0" step="0.01" disabled={pending || confirmCreate} value={line.unitCost} onChange={(event) => updateLine(index, { unitCost: event.target.value })} className={fieldClass} />
            </label>

            <button
              type="button"
              disabled={pending || confirmCreate || lines.length === 1}
              onClick={() => setLines((current) => current.filter((_, position) => position !== index))}
              aria-label={"Remove line " + (index + 1)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Remove
            </button>
            <p className="text-xs text-slate-500 md:col-span-4">Line {index + 1} · Estimated line total: {currency} {(Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.unitCost) || 0)).toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        ))}

        {inventory.length === 0 ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">No inventory records are available. Add a product or variant before creating a purchase order.</p> : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Estimated draft total</p>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-navy-950">{currency} {total.toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p className="mt-1 text-xs text-slate-500">{lines.length} line {lines.length === 1 ? "item" : "items"} · Supplier costs entered above</p>
          </div>
          <button type="submit" disabled={pending || confirmCreate || !suppliers.length || !inventory.length} className="min-h-12 rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
            Review purchase order
          </button>
        </div>
      </section>

      {confirmCreate ? (
        <section role="group" aria-label="Confirm purchase order creation" className="sticky bottom-3 z-20 rounded-2xl border border-amber-300 bg-white p-5 shadow-xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Final review</p>
          <h2 className="mt-1 text-lg font-bold text-navy-950">Create this draft purchase order?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">The system will create a draft for {suppliers.find((supplier) => supplier.id === supplierId)?.name ?? "the selected supplier"} with {lines.length} line item(s), totalling {currency} {total.toLocaleString("en-MW", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}. No stock is received by creating the draft.</p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={pending} onClick={() => setConfirmCreate(false)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Continue editing</button>
            <button type="button" disabled={pending} onClick={createDraft} className="min-h-11 rounded-lg bg-brand-700 px-5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50">{pending ? "Creating draft…" : "Confirm and create draft"}</button>
          </div>
        </section>
      ) : null}
    </form>
  );
}
