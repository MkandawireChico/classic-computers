"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";
import { trackRentalAction } from "./actions";
import type { TrackedRental } from "@/lib/data/rental-tracking";

export function RentalTrackingWidget() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rental, setRental] = useState<TrackedRental | null>(null);

  function handleSubmit(formData: FormData) {
    setError(null);
    setRental(null);
    const trackingToken = formData.get("trackingToken")?.toString().trim() ?? "";
    if (!trackingToken) {
      setError("Enter the tracking code from your rental confirmation.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await trackRentalAction({ trackingToken });
        if ("error" in result) setError(result.error);
        else setRental(result);
      } catch {
        setError("We couldn't retrieve your rental update. Check your connection and try again.");
      }
    });
  }

  return (
    <div className="rounded-card border border-surface-border p-4">
      <h3 className="mb-2 text-sm font-semibold text-gray-900">Track a rental request</h3>
      <form action={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label htmlFor="rental-tracking-code" className="mb-1.5 block text-sm font-medium text-gray-700">
            Private tracking code
          </label>
          <input
            id="rental-tracking-code"
            name="trackingToken"
            type="text"
            required
            maxLength={200}
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter the code from your confirmation"
            aria-describedby="rental-tracking-help"
            className="min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <p id="rental-tracking-help" className="mt-1.5 text-xs text-slate-500">
            Keep this code private. You need it to view your guest rental request.
          </p>
        </div>
        <Button type="submit" isLoading={isPending} disabled={isPending} className="min-h-11 w-full self-end sm:w-auto">
          Track rental
        </Button>
      </form>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger" className="mt-2">{error}</Alert></div> : null}
      {rental ? (
        <div aria-live="polite" className="mt-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-900">{rental.productName ?? "Rental"}</span>
            <Badge variant="info">{rental.status}</Badge>
          </div>
          <p className="mt-1 text-slate-600">
            <span className="text-slate-600">{rental.startDate} – {rental.endDate}</span> · Qty {rental.quantity}
          </p>
          {rental.totalCharge ? <p className="text-gray-600">Total: {formatMoney(rental.totalCharge)}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
