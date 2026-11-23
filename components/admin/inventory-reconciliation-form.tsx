"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordInventoryReconciliationAction } from "@/app/admin/inventory/actions";

export function InventoryReconciliationForm({
  inventoryId,
  difference,
}: {
  inventoryId: string;
  difference: number;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || difference === 0 || note.trim().length < 10) return;

    const confirmed = window.confirm(
      `Record a ledger-only correction of ${difference > 0 ? "+" : ""}${difference} units? This will not change physical stock. Confirm the count and supporting evidence first.`,
    );
    if (!confirmed) return;

    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const result = await recordInventoryReconciliationAction({
          inventoryId,
          note: note.trim(),
        });
        if (!result.success) {
          setError(result.error);
          return;
        }
        setSuccess(
          `Recorded a ${result.difference > 0 ? "+" : ""}${result.difference} unit ledger correction. Physical stock was not changed.`,
        );
        setNote("");
        router.refresh();
      } catch (cause) {
        console.error("Inventory reconciliation failed:", cause);
        setError("The reconciliation could not be completed. Refresh the page and check the movement history before trying again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-xl border border-status-warning/40 bg-status-warning/5 p-4">
      <div>
        <h3 className="text-sm font-semibold text-navy-950">Record a verified opening-balance correction</h3>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          This appends a correction to the immutable ledger so its net total matches the verified physical count. It does not change the physical stock quantity. Use only after a physical count and review of available records.
        </p>
      </div>
      {error ? <p role="alert" className="text-sm text-status-danger">{error}</p> : null}
      {success ? <p role="status" className="text-sm text-status-success">{success}</p> : null}
      <div className="space-y-1">
        <label htmlFor="inventory-reconciliation-note" className="block text-xs font-medium text-navy-900">
          Physical count and evidence
        </label>
        <textarea
          id="inventory-reconciliation-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={isPending}
          required
          minLength={10}
          maxLength={500}
          rows={3}
          placeholder="Describe the physical count, date, and records checked..."
          className="w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
        />
        <p className="text-xs text-slate-500">{note.trim().length}/500 characters. Minimum 10.</p>
      </div>
      <button
        type="submit"
        disabled={isPending || note.trim().length < 10 || difference === 0}
        aria-busy={isPending}
        className="min-h-11 rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Recording correction…" : "Record ledger correction"}
      </button>
    </form>
  );
}
