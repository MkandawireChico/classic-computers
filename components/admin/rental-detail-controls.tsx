"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { updateRentalStatusAction, updateRentalInternalNotesAction, setRentalChargeAction } from "@/app/admin/rentals/actions";
import type { AdminRentalDetail } from "@/lib/data/admin/rentals";

const NEXT_STATUS: Record<string, string[]> = {
  requested: ["approved", "cancelled"],
  approved: ["ready", "cancelled"],
  ready: ["active", "cancelled"],
  active: ["returned", "overdue", "damaged", "lost"],
  overdue: ["returned", "damaged", "lost"],
  returned: [],
  damaged: [],
  lost: [],
  cancelled: [],
};

export function RentalDetailControls({ rental }: { rental: AdminRentalDetail }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [internalNotes, setInternalNotes] = useState(rental.internal_notes ?? "");
  const [charge, setCharge] = useState(rental.total_charge ?? 0);

  async function run(fn: () => Promise<{ success: boolean; error?: string }>) {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      const result = await fn();
      if (!result.success) setError(result.error ?? "Something went wrong.");
      else router.refresh();
    } catch {
      setError("The rental update failed. Refresh the page and try again.");
    } finally {
      setIsPending(false);
    }
  }

  const nextOptions = NEXT_STATUS[rental.status] ?? [];

  return (
    <div aria-busy={isPending} className="space-y-4">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      <section aria-label="Rental status actions">
        <p className="mb-1 text-xs font-medium uppercase text-gray-500">Status</p>
        {nextOptions.length === 0 ? (
          <p className="text-xs text-gray-500">Final status.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {nextOptions.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === "cancelled" || s === "damaged" || s === "lost" ? "danger" : "outline"}
                isLoading={isPending}
                disabled={isPending}
                onClick={() => {
                  const message = s === "cancelled"
                    ? "Cancel this rental request?"
                    : s === "active"
                      ? "Confirm handover? This action deducts the rental quantity from stock."
                      : s === "returned"
                        ? "Confirm the equipment has been returned? This action restores the rental quantity to stock."
                        : s === "damaged" || s === "lost"
                          ? `Mark this equipment as ${s}? Review the stock impact before continuing.`
                          : null;
                  if (message && !window.confirm(message)) return;
                  run(() => updateRentalStatusAction({ bookingId: rental.id, newStatus: s }));
                }}
              >
                {s}
              </Button>
            ))}
          </div>
        )}
        {(nextOptions.includes("active") || nextOptions.includes("returned")) ? (
          <p className="mt-1 text-xs text-gray-500">
            Moving to &ldquo;active&rdquo; deducts stock; &ldquo;returned&rdquo; restores it —
            both through the same inventory ledger used everywhere else.
          </p>
        ) : null}
      </section>

      <div>
        <label htmlFor="rental-agreed-charge" className="mb-1 block text-xs font-medium uppercase text-gray-500">Agreed rental charge (MWK)</label>
        <p className="mb-2 text-xs text-slate-500">Recording a charge does not confirm payment. Verify deposits and balances separately before handing over equipment.</p>
        <div className="flex items-center gap-2">
          <input id="rental-agreed-charge" type="number" min="0" max="1000000000" step="0.01" aria-label="Agreed rental charge in Malawi kwacha" value={charge} disabled={isPending} onChange={(e) => setCharge(Number(e.target.value))} className="min-h-10 w-36 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          <Button size="sm" variant="outline" disabled={isPending || !Number.isFinite(charge) || charge < 0 || charge > 1_000_000_000 || Math.abs(charge * 100 - Math.round(charge * 100)) > 1e-7} isLoading={isPending} onClick={() => run(() => setRentalChargeAction({ bookingId: rental.id, totalCharge: charge }))}>
            Save
          </Button>
        </div>
      </div>

      {rental.notes ? (
        <div>
          <h3 className="mb-1 text-xs font-medium uppercase text-gray-500">Customer&apos;s request notes</h3>
          <p className="rounded-card border border-surface-border bg-surface-muted p-2 text-sm text-gray-700">{rental.notes}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="rental-internal-notes" className="mb-1 block text-xs font-medium uppercase text-gray-500">Internal notes (staff only — never shown to the customer)</label>
        <textarea id="rental-internal-notes" disabled={isPending} value={internalNotes} maxLength={1000} onChange={(e) => setInternalNotes(e.target.value)} rows={4} className="min-h-24 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span aria-live="polite" className="text-xs text-slate-500">{internalNotes.length}/1,000</span>
          <Button size="sm" disabled={isPending || internalNotes.length > 1000} className="mt-1" isLoading={isPending} onClick={() => run(() => updateRentalInternalNotesAction({ bookingId: rental.id, notes: internalNotes }))}>
            Save internal note
          </Button>
        </div>
      </div>
    </div>
  );
}
