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
  const [confirmCorrection, setConfirmCorrection] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || difference === 0 || note.trim().length < 10) return;

    setConfirmCorrection(true);
  }

  function confirmCorrectionSubmission() {
    if (isPending || note.trim().length < 10 || difference === 0) return;
    setConfirmCorrection(false);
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
    <form onSubmit={handleSubmit} aria-busy={isPending} className="mt-4 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-800">Inventory audit</p>\n        <h3 className="mt-1 text-base font-bold text-navy-950">Record a verified ledger correction</h3>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
          This appends a correction to the immutable ledger so its net total matches the verified physical count. It does not change the physical stock quantity. Use only after a physical count and review of available records.
        </p>
      </div>
      {error ? <p role="alert" aria-live="assertive" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}
      {success ? <p role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p> : null}
      {confirmCorrection ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4" role="group" aria-label="Confirm inventory ledger correction">
          <h4 className="text-sm font-bold text-amber-950">Confirm ledger correction of {difference > 0 ? "+" : ""}{difference} units?</h4>
          <p className="mt-1 text-sm leading-5 text-amber-900">This adds an audit entry only. Physical stock quantity will not change. Confirm the physical count and supporting evidence before posting.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={isPending} onClick={() => setConfirmCorrection(false)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Review evidence</button>
            <button type="button" disabled={isPending || note.trim().length < 10} onClick={confirmCorrectionSubmission} className="min-h-10 rounded-lg bg-amber-800 px-4 text-sm font-bold text-white hover:bg-amber-900 disabled:opacity-50">Confirm correction</button>
          </div>
        </div>
      ) : null}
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
          className="cc-form-control min-h-[112px] resize-y"
        />
        <p className="text-xs text-slate-500">{note.trim().length}/500 characters. Minimum 10. Include the count date and records reviewed.</p>
      </div>
      <button
        type="submit"
        disabled={isPending || note.trim().length < 10 || difference === 0}
        aria-busy={isPending}
        className="min-h-11 w-full rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {isPending ? "Recording correction…" : "Record ledger correction"}
      </button>
    </form>
  );
}
