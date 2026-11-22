"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending || delta === 0) return;
    if (delta < 0 && !window.confirm(`Reduce stock by ${Math.abs(delta)} units? Check the physical stock count before confirming.`)) return;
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
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      {error ? <p role="alert" aria-live="assertive" className="w-full text-xs text-status-danger">{error}</p> : null}
      <div className="space-y-1">
        <label htmlFor="stock-movement-reason" className="text-xs font-medium text-gray-700">Reason</label>
        <select
          id="stock-movement-reason"
          value={movementType}
          onChange={(e) => setMovementType(e.target.value)}
          className="rounded-card border border-surface-border px-2 py-1.5 text-sm"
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
          type="number"
          step="1"
          min="-2147483647"
          max="2147483647"
          value={delta}
          onChange={(e) => setDelta(Number(e.target.value))}
          className="w-24 rounded-card border border-surface-border px-2 py-1.5 text-sm"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="stock-movement-note" className="text-xs font-medium text-gray-700">Note</label>
        <input
          id="stock-movement-note"
          value={note}
          required
          placeholder="Reason for this stock change"
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className="rounded-card border border-surface-border px-2 py-1.5 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={isPending || delta === 0 || note.trim().length < 3}
        className="h-9 rounded-card bg-brand-500 px-3 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
      >
        Apply
      </button>
    </form>
  );
}
