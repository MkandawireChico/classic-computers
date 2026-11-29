"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { adjustInventoryAction } from "@/app/admin/inventory/actions";

const MOVEMENT_LABELS: Record<string, string> = {
  opening: "Opening stock",
  adjustment: "Adjustment",
  damage: "Damage",
  lost: "Lost",
  correction: "Correction",
  return: "Return",
};

export function StockAdjustForm({ inventoryId, onDone }: { inventoryId: string; onDone?: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [movementType, setMovementType] = useState("adjustment");
  const [delta, setDelta] = useState(0);
  const [note, setNote] = useState("");
  const [confirmReduction, setConfirmReduction] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || delta === 0 || note.trim().length < 3) return;
    if (delta < 0 && !confirmReduction) {
      setConfirmReduction(true);
      return;
    }
    setConfirmReduction(false);
    setError(null);
    startTransition(async () => {
      try {
        const result = await adjustInventoryAction({
          inventoryId,
          movementType,
          quantityDelta: delta,
          note: note.trim(),
        });
        if (!result.success) {
          setError(result.error);
          return;
        }
        setDelta(0);
        setNote("");
        router.refresh();
        onDone?.();
      } catch (cause) {
        console.error("Stock adjustment action failed:", cause);
        setError("The stock adjustment could not be completed. Refresh the page and check the movement history before trying again.");
      }
    });
  }

  const directionValid = movementType === "opening" || movementType === "return" ? delta > 0 : movementType === "damage" || movementType === "lost" ? delta < 0 : delta !== 0;\n  const valid = directionValid && note.trim().length >= 3;
  const directionHelp = movementType === "opening" || movementType === "return" ? "This movement reason must add stock." : movementType === "damage" || movementType === "lost" ? "This movement reason must reduce stock." : "Choose the sign based on whether stock is increasing or decreasing.";\n  const impact = delta > 0
    ? "Add " + delta + " units"
    : delta < 0
      ? "Remove " + Math.abs(delta) + " units"
      : "No quantity change entered";

  return (
    <form onSubmit={handleSubmit} aria-busy={isPending} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Inventory control</p>
        <h3 className="mt-1 text-base font-bold text-navy-950">Record a stock movement</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Use a positive quantity to add stock or a negative quantity to reduce stock. Every adjustment is recorded in the permanent inventory movement history.</p>
      </div>

      {error ? <p role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1.5">
          <span className="cc-form-label">Movement reason</span>
          <select disabled={isPending || confirmReduction} value={movementType} onChange={(event) => setMovementType(event.target.value)} className="cc-form-control">
            {Object.entries(MOVEMENT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <span className="block text-xs text-slate-500">{directionHelp}</span>
        </label>

        <label className="space-y-1.5">
          <span className="cc-form-label">Quantity change</span>
          <input
            disabled={isPending || confirmReduction}
            type="number"
            inputMode="numeric"
            step="1"
            min="-2147483647"
            max="2147483647"
            value={delta}
            onChange={(event) => setDelta(Number(event.target.value))}
            aria-describedby="stock-adjust-quantity-help"
            className="cc-form-control"
          />
          <span id="stock-adjust-quantity-help" className="block text-xs text-slate-500">Enter a positive number to add stock or a negative number to remove stock.</span>
        </label>

        <label className="space-y-1.5 md:col-span-2">
          <span className="cc-form-label">Movement note <span className="text-rose-600">*</span></span>
          <input
            disabled={isPending || confirmReduction}
            value={note}
            required
            minLength={3}
            placeholder="Record the physical count, reason or supporting reference"
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
            className="cc-form-control"
          />
          <span className="block text-xs text-slate-500">At least 3 characters. This note forms part of the stock audit trail.</span>
        </label>
      </div>

      <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Adjustment preview</p>
          <p className="mt-1 text-base font-bold text-navy-950">{impact}</p>
          <p className="mt-1 text-xs text-slate-500">{MOVEMENT_LABELS[movementType]} · Audit history will be updated</p>{!directionValid && delta !== 0 ? <p className="mt-1 text-xs font-semibold text-rose-700">{directionHelp}</p> : null}
        </div>
        <button
          type="submit"
          disabled={isPending || !valid || confirmReduction}
          aria-busy={isPending}
          className="min-h-11 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Recording movement…" : "Review stock movement"}
        </button>
      </div>

      {confirmReduction ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4" role="group" aria-label="Confirm stock reduction">
          <p className="text-sm font-bold text-amber-950">Confirm removal of {Math.abs(delta)} units?</p>
          <p className="mt-1 text-sm leading-5 text-amber-900">Reason: {MOVEMENT_LABELS[movementType]}. Note: {note.trim()}. Check the physical count before posting. The adjustment will be recorded in the permanent inventory movement history.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setConfirmReduction(false)}>Continue editing</Button>
            <Button type="submit" disabled={isPending || delta >= 0 || note.trim().length < 3} isLoading={isPending}>Confirm stock reduction</Button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
