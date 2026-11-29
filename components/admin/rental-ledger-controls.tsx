"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { issueRentalInvoiceAction, recordRentalConditionAction, recordRentalPaymentAction } from "@/app/admin/rentals/actions";
import type { AdminRentalDetail } from "@/lib/data/admin/rentals";
import { formatMoney } from "@/lib/format/money";

const EVENT_LABELS: Record<string, string> = {
  checkout: "Handover inspection",
  return: "Return inspection",
  damage: "Damage assessment",
  loss: "Lost equipment report",
};

export function RentalLedgerControls({ rental }: { rental: AdminRentalDetail }) {
  const router = useRouter();
  const [type, setType] = useState<"payment" | "refund">("payment");
  const [provider, setProvider] = useState("Cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const [eventType, setEventType] = useState("checkout");
  const [condition, setCondition] = useState("good");
  const [conditionNotes, setConditionNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoicePending, setInvoicePending] = useState(false);
  const [invoiceFeedback, setInvoiceFeedback] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"payment" | "condition" | null>(null);

  const paid = rental.paymentTransactions.reduce((sum, row) => sum + (row.transaction_type === "payment" ? row.amount : 0), 0);
  const refunded = rental.paymentTransactions.reduce((sum, row) => sum + (row.transaction_type === "refund" ? row.amount : 0), 0);
  const net = paid - refunded;
  // Keep negative balances visible. A credit can indicate a refund or
  // historical ledger inconsistency and should not be silently displayed as zero.
  const outstanding = rental.total_charge === null ? null : rental.total_charge - net;
  const refundable = Math.max(net, 0);
  const recordedEvents = new Set(rental.conditionReports.map((row) => row.event_type));
  const eventsByStatus: Record<string, string[]> = {
    ready: ["checkout"],
    active: ["return", "damage", "loss"],
    overdue: ["return", "damage", "loss"],
  };
  const availableEvents = (eventsByStatus[rental.status] ?? []).filter((event) => !recordedEvents.has(event));
  const selectedEvent = availableEvents.includes(eventType) ? eventType : availableEvents[0] ?? "";
  const hasRefund = refunded > 0;
  const latestReport = rental.conditionReports[rental.conditionReports.length - 1];

  async function generateInvoice() {
    if (invoicePending) return;
    setInvoicePending(true); setInvoiceFeedback(null); setError(null);
    try {
      const result = await issueRentalInvoiceAction({ bookingId: rental.id });
      if (!result.success) { setError(result.error); return; }
      setInvoiceFeedback(`Invoice #${result.documentNumber} has been issued and is available in the customer invoice area.`);
      router.refresh();
    } catch { setError("Could not issue the rental invoice. Refresh and try again."); }
    finally { setInvoicePending(false); }
  }
  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const limit = type === "payment" ? outstanding ?? 0 : refundable;
    const numericAmount = Number(amount);
    if (!verified) { setError("Confirm you checked the provider account first."); return; }
    if (!provider.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > limit) {
      setError("Enter a valid amount within the current rental balance."); return;
    }
    setConfirmAction("payment");
  }

  async function confirmPayment() {
    if (pending) return;
    const numericAmount = Number(amount);
    const currentLimit = type === "payment" ? outstanding ?? 0 : refundable;
    if (!verified || !provider.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > currentLimit) {
      setError("Review the verified provider, amount and current rental balance before recording.");
      setConfirmAction(null);
      return;
    }
    setConfirmAction(null);
    setPending(true); setError(null);
    try {
      const result = await recordRentalPaymentAction({
        bookingId: rental.id, transactionType: type, provider, amount: numericAmount, providerReference: reference,
      });
      if (!result.success) { setError(result.error); return; }
      setAmount(""); setReference(""); setVerified(false); router.refresh();
    } catch { setError("Could not record the rental transaction. Refresh and try again."); }
    finally { setPending(false); }
  }
  }

  async function submitCondition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!selectedEvent || conditionNotes.trim().length < 3) {
      setError("Choose an inspection type and enter the inspection findings.");
      return;
    }
    setConfirmAction("condition");
  }

  async function confirmConditionReport() {
    if (pending) return;
    if (!selectedEvent || conditionNotes.trim().length < 3) {
      setError("Review the inspection type and findings before saving.");
      setConfirmAction(null);
      return;
    }
    setConfirmAction(null);
    setPending(true); setError(null);
    try {
      const result = await recordRentalConditionAction({
        bookingId: rental.id, eventType: selectedEvent, condition, notes: conditionNotes,
      });
      if (!result.success) { setError(result.error); return; }
      setConditionNotes(""); router.refresh();
    } catch { setError("Could not save the condition report. Refresh and try again."); }
    finally { setPending(false); }
  }

  return (
    <div className="space-y-5">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      {confirmAction ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4" role="group" aria-label="Confirm rental record">
          <h2 className="text-sm font-bold text-amber-950">{confirmAction === "payment" ? "Confirm rental financial transaction" : "Confirm equipment condition report"}</h2>
          <p className="mt-1 text-sm leading-5 text-amber-900">
            {confirmAction === "payment"
              ? `Record ${type} of ${formatMoney(Number(amount) || 0)} through ${provider}. Only continue after verifying the provider account and transaction reference.`
              : `Save the ${EVENT_LABELS[selectedEvent]?.toLowerCase() ?? "equipment"} report as a permanent audit record. Check the condition and inspection notes before saving.`}
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmAction(null)}>Review details</Button>
            <Button type="button" disabled={pending} isLoading={pending} onClick={confirmAction === "payment" ? confirmPayment : confirmConditionReport}>Confirm and save</Button>
          </div>
        </div>
      ) : null}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-slate-950">Rental payment ledger</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" isLoading={invoicePending} disabled={invoicePending || rental.total_charge === null || ["requested", "cancelled"].includes(rental.status)} onClick={generateInvoice}>
            Issue rental invoice
          </Button>
          {invoiceFeedback ? <p role="status" aria-live="polite" className="text-xs text-emerald-700">{invoiceFeedback}</p> : null}
        </div>
        <p className="mt-2 text-xs text-slate-500">Creates one itemised MWK invoice from the agreed rental charge. Repeated requests return the existing invoice.</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">Only record funds after confirming the payment or refund in the provider account. All rental charges and transactions use MWK.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Agreed charge</p><p className="mt-1 font-bold text-slate-950">{rental.total_charge === null ? "Not set" : formatMoney(rental.total_charge)}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Verified net received</p><p className="mt-1 font-bold text-slate-950">{formatMoney(net)}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{outstanding !== null && outstanding < 0 ? "Credit / review" : "Outstanding"}</p><p className={`mt-1 font-bold ${outstanding !== null && outstanding < 0 ? "text-amber-800" : "text-slate-950"}`}>{outstanding === null ? "Set charge first" : formatMoney(Math.abs(outstanding))}</p></div>
          <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Refunded</p><p className="mt-1 font-bold text-slate-950">{formatMoney(refunded)}</p></div>
        </div>
        <form onSubmit={submitPayment} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">Transaction
              <select id="rental-transaction-type" disabled={pending} value={type} onChange={(e) => { setType(e.target.value as "payment" | "refund"); setVerified(false); }} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60">
                <option value="payment">Payment received</option><option value="refund">Refund processed</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">Provider
              <input required disabled={pending} maxLength={80} value={provider} onChange={(e) => setProvider(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" placeholder="Cash, bank, TNM Mpamba..." />
            </label>
            <label className="text-xs font-semibold text-slate-700">Amount (MWK)
              <input required disabled={pending} type="number" min="0.01" step="0.01" max={type === "payment" ? outstanding ?? 0 : refundable} value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
            </label>
            <label className="text-xs font-semibold text-slate-700">Provider reference
              <input disabled={pending} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" placeholder="Optional" />
            </label>
          </div>
          <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            <input type="checkbox" disabled={pending} checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-surface-border text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60" />
            <span>I checked the provider account and confirmed this {type === "payment" ? "payment was received" : "refund was processed"}.</span>
          </label>
          <Button type="submit" size="sm" isLoading={pending} disabled={pending || !verified || (type === "payment" ? outstanding === null || outstanding <= 0 || hasRefund : refundable <= 0)}>{type === "payment" ? "Record verified payment" : "Record verified refund"}</Button>
          {type === "payment" && outstanding !== null && outstanding < 0 ? <p className="text-xs text-amber-800">The verified net received exceeds the agreed charge. Review the ledger and correct the charge or refund records before accepting more funds.</p> : null}
        </form>
        {type === "payment" && hasRefund ? <p className="mt-2 text-xs text-amber-800">Further payments are disabled after a refund has been recorded.</p> : null}
        {rental.paymentTransactions.length ? (
          <ol className="mt-4 space-y-2 border-t border-slate-100 pt-3">
            {rental.paymentTransactions.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-2 text-xs">
              <span className="min-w-0 text-slate-600">
                <span className="block font-medium text-slate-800">{row.transaction_type === "refund" ? "Refund" : "Payment"} · {row.provider}</span>
                <span className="mt-0.5 block break-all text-slate-500">{new Date(row.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })} · {row.recorded_by_name ?? "Staff member"}{row.provider_reference ? ` · Ref: ${row.provider_reference}` : ""}</span>
              </span>
              <strong className={row.transaction_type === "refund" ? "text-rose-700" : "text-emerald-700"}>{row.transaction_type === "refund" ? "−" : "+"}{formatMoney(row.amount)}</strong>
            </li>)}
          </ol>
        ) : <p className="mt-4 text-xs text-slate-500">No verified rental transactions recorded.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-slate-950">Equipment condition</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">Record a condition report before handover, return, damage or loss status changes. Reports are retained as an audit record.</p>
        {availableEvents.length ? (
          <form onSubmit={submitCondition} className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">Inspection type
              <select id="rental-inspection-type" disabled={pending} value={selectedEvent} onChange={(e) => setEventType(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60">
                {availableEvents.map((event) => <option key={event} value={event}>{EVENT_LABELS[event]}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">Overall condition
              <select id="rental-inspection-condition" disabled={pending} value={condition} onChange={(e) => setCondition(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 text-sm text-navy-950 outline-none transition-colors hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60">
                <option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="damaged">Damaged</option><option value="missing">Missing</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">Inspection notes
              <textarea id="rental-inspection-notes" required minLength={3} maxLength={1500} rows={3} disabled={pending} value={conditionNotes} onChange={(e) => setConditionNotes(e.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" placeholder="Record visible condition, accessories, faults or missing items." />
            </label>
            <Button type="submit" size="sm" isLoading={pending} disabled={pending || conditionNotes.trim().length < 3}>Save condition report</Button>
          </form>
        ) : <p className="mt-3 text-xs text-slate-600">{recordedEvents.size === 4 ? "All four condition report types have been recorded." : rental.status === "ready" ? "The handover inspection is already recorded. Complete handover before recording a return, damage or loss inspection." : rental.status === "active" || rental.status === "overdue" ? "All applicable inspections for this rental stage have been recorded." : "No inspection is available at this rental stage."}</p>}
        {latestReport ? <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Latest: {EVENT_LABELS[latestReport.event_type]} · {latestReport.condition} · {latestReport.recorded_by_name ?? "Staff member"}</p> : null}
        <ol className="mt-3 space-y-3">
          {rental.conditionReports.map((row) => <li key={row.id} className="border-t border-slate-100 pt-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2"><strong className="text-slate-800">{EVENT_LABELS[row.event_type]} · {row.condition}</strong><span className="text-slate-500">{new Date(row.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</span></div>
            <p className="mt-1 whitespace-pre-wrap text-slate-600">{row.notes}</p><p className="mt-1 text-slate-400">Recorded by {row.recorded_by_name ?? "Staff member"}</p>
          </li>)}
        </ol>
      </section>
    </div>
  );
}
