"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { saveCourierDispatchAction } from "@/app/admin/orders/actions";

type DispatchStatus = "ready_for_dispatch" | "handed_to_courier" | "in_transit" | "delivered" | "exception";
const LABELS: Record<DispatchStatus, string> = {
  ready_for_dispatch: "Ready for dispatch",
  handed_to_courier: "Handed to courier",
  in_transit: "In transit",
  delivered: "Delivered",
  exception: "Delivery exception",
};
const NEXT: Record<DispatchStatus, DispatchStatus[]> = {
  ready_for_dispatch: ["handed_to_courier", "exception"],
  handed_to_courier: ["in_transit", "delivered", "exception"],
  in_transit: ["delivered", "exception"],
  exception: ["handed_to_courier", "in_transit"],
  delivered: [],
};

export function CourierDispatchManager({ orderId, initial }: {
  orderId: string;
  initial: {
    dispatch_status: DispatchStatus;
    tracking_reference: string | null;
    customer_update: string | null;
    dispatched_at: string | null;
    delivered_at: string | null;
  } | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<DispatchStatus>(initial?.dispatch_status ?? "ready_for_dispatch");
  const [tracking, setTracking] = useState(initial?.tracking_reference ?? "");
  const [customerUpdate, setCustomerUpdate] = useState(initial?.customer_update ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const current = initial?.dispatch_status ?? "ready_for_dispatch";
  const options = NEXT[current];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveCourierDispatchAction({
        orderId, dispatchStatus: status, trackingReference: tracking, customerUpdate,
      });
      if (!result.success) { setError(result.error); return; }
      setSaved(true);
      router.refresh();
    } catch {
      setError("We could not save the courier handoff. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div>
        <h3 className="text-sm font-bold text-slate-950">Courier handoff</h3>
        <p className="mt-1 text-xs leading-5 text-slate-600">Record dispatch and tracking details. Customer updates appear in their order history. This does not change payment status or the order total.</p>
      </div>
      {error ? <div role="alert"><Alert variant="danger">{error}</Alert></div> : null}
      {saved ? <div role="status"><Alert variant="success">Courier dispatch details saved.</Alert></div> : null}
      <label className="block text-xs font-semibold text-slate-700">
        Dispatch status
        <select value={status} disabled={pending || current === "delivered"} onChange={(e) => setStatus(e.target.value as DispatchStatus)}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-100">
          <option value={current}>{LABELS[current]}</option>
          {options.map((next) => <option key={next} value={next}>{LABELS[next]}</option>)}
        </select>
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Courier tracking / consignment reference
        <input value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={120} disabled={pending}
          placeholder="Enter the courier reference"
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-100" />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Customer-facing update
        <textarea value={customerUpdate} onChange={(e) => setCustomerUpdate(e.target.value)} maxLength={500} rows={3} disabled={pending}
          placeholder="Optional update for the customer"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-slate-100" />
        <span className="mt-1 block font-normal text-slate-500">{customerUpdate.length}/500 characters</span>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {initial?.dispatched_at ? `Handed off ${new Date(initial.dispatched_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : "Not yet handed to the courier"}
          {initial?.delivered_at ? ` · Delivered ${new Date(initial.delivered_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : ""}
        </p>
        <Button type="submit" size="sm" isLoading={pending} disabled={pending || current === "delivered"}>Save dispatch update</Button>
      </div>
    </form>
  );
}
