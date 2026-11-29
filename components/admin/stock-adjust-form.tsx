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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending || delta === 0) return;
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

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_140px_minmax(220px,1.5fr)_auto] lg:items-end">
      {error ? <p role="alert" aria-live="assertive" className="w-full text-xs text-status-danger">{error}</p> : null}
      {confirmReduction ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:col-span-2 lg:col-span-4" role="group" aria-label="Confirm stock reduction">
          <p className="text-sm font-bold text-amber-950">Confirm stock reduction of {Math.abs(delta)} units?</p>
          <p className="mt-1 text-sm leading-5 text-amber-900">Reason: {MOVEMENT_LABELS[movementType]}. Check the physical count and note before posting. The adjustment will be recorded in the permanent inventory movement history.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setConfirmReduction(false)}>Review adjustment</Button>
            <Button type="submit" disabled={isPending || delta >= 0 || note.trim().length < 3} isLoading={isPending}>Confirm reduction</Button>
          </div>
        </div>
      ) : null}
      <div className="space-y-1">
        <label htmlFor="stock-movement-reason" className="text-xs font-medium text-gray-700">Reason</label>
        <select
          id="stock-movement-reason"
          disabled={isPending || confirmReduction}
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          className="cc-form-control"
        >
          {Object.entries(MOVEMENT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="stock-movement-quantity" className="text-xs font-medium text-gray-700">Change (+/-)</label>
        <input
          id="stock-movement-quantity"
          disabled={isPending || confirmReduction}
          type="number"
          inputMode="numeric"
          step="1"
          min="-2147483647"
          max="2147483647"
          value={delta}
          onChange={(e) => setDelta(Number(e.target.value))}
          className="cc-form-control w-full"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="stock-movement-note" className="text-xs font-medium text-gray-700">Note</label>
        <input
          id="stock-movement-note"
          disabled={isPending || confirmReduction}
          value={note}
          required
          placeholder="Reason for this stock change"
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className="cc-form-control"
        />
      </div>
      <button
        type="submit"
        aria-disabled={isPending || delta === 0 || note.trim().length < 3 || confirmReduction}
        aria-busy={isPending}
        disabled={isPending || delta === 0 || note.trim().length < 3 || confirmReduction}
        className="min-h-10 rounded-card bg-brand-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Apply
      </button>
    </form>
  );
}
