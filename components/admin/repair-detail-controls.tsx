"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";
import {
  updateRepairStatusAction,
  assignTechnicianAction,
  setRepairQuoteAction,
  addRepairUpdateAction,
  addRepairPartAction,
  removeRepairPartAction,
  addRepairWorkLogAction,
} from "@/app/admin/repairs/actions";
import type { AdminRepairDetail, RepairStockOption } from "@/lib/data/admin/repairs";

function getBlantyreDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Blantyre",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const NEXT_STATUS: Record<string, string[]> = {
  checked_in: ["diagnosing", "cancelled"],
  diagnosing: ["quoted", "cancelled"],
  quoted: ["awaiting_approval", "cancelled"],
  awaiting_approval: ["in_progress", "cancelled"],
  in_progress: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function RepairDetailControls({
  repair,
  technicians,
  stockOptions,
}: {
  repair: AdminRepairDetail;
  technicians: Array<{ id: string; name: string | null }>;
  stockOptions: RepairStockOption[];
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [isInternal, setIsInternal] = useState(true);
  const [quote, setQuote] = useState(String(repair.quote_amount ?? 0));
  const [partForm, setPartForm] = useState({ partName: "", cost: 0, quantity: 1 });
  const [stockInventoryId, setStockInventoryId] = useState("");
  const [partToRemove, setPartToRemove] = useState<{ id: string; name: string } | null>(null);
  const [statusToConfirm, setStatusToConfirm] = useState<string | null>(null);
  const [workLog, setWorkLog] = useState({ workDate: getBlantyreDate(), durationMinutes: 30, workPerformed: "" });
  const selectedStockOption = stockOptions.find((option) => option.inventory_id === stockInventoryId) ?? null;

  async function run(fn: () => Promise<{ success: boolean; error?: string }>) {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      const result = await fn();
      if (!result.success) setError(result.error ?? "Something went wrong.");
      else router.refresh();
    } catch {
      setError("The repair update failed. Refresh the page and try again.");
    } finally {
      setIsPending(false);
    }
  }

  const loggedHours = Math.floor(repair.loggedMinutes / 60);
  const loggedRemainder = repair.loggedMinutes % 60;
  const labourCost = repair.internalLabourRate !== null
    ? (repair.loggedMinutes / 60) * repair.internalLabourRate
    : null;
  const totalRecordedCost = labourCost !== null ? repair.partsCostTotal + labourCost : null;
  const revenueBasis = repair.finalInvoice?.taxable_amount ?? repair.latestQuotation?.taxable_amount ?? null;
  const revenueBasisLabel = repair.finalInvoice ? "Final invoice" : "Provisional quotation";
  const partsBalance = revenueBasis !== null ? revenueBasis - repair.partsCostTotal : null;
  const estimatedContribution = revenueBasis !== null && totalRecordedCost !== null
    ? revenueBasis - totalRecordedCost
    : null;

  return (
    <div aria-busy={isPending} className="space-y-6">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      <section className="rounded-xl border border-surface-border bg-surface-muted p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Repair cost overview</p>
            <h3 className="mt-1 text-base font-semibold text-navy-950">Parts, labour time and selling price</h3>
          </div>
          {repair.latestQuotation ? <Badge variant={repair.latestQuotation.status === "accepted" ? "success" : "info"}>Quotation #{repair.latestQuotation.document_number} · {repair.latestQuotation.status.replace(/_/g, " ")}</Badge> : <Badge variant="warning">No quotation</Badge>}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <p className="text-xs text-slate-500">Internal parts cost</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy-950">{formatMoney(repair.partsCostTotal)}</p>
          </div>
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <p className="text-xs text-slate-500">Technician time logged</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy-950">{loggedHours}h {loggedRemainder}m</p>
          </div>
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <p className="text-xs text-slate-500">{repair.finalInvoice ? "Total invoiced selling price, before tax" : "Quoted selling price, before tax"}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy-950">{revenueBasis !== null ? formatMoney(revenueBasis) : "Not quoted"}</p>
          </div>
        </div>
        {partsBalance !== null ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3 text-sm">
            <span className="font-medium text-navy-800">{revenueBasisLabel} less parts cost</span>
            <span className="font-semibold tabular-nums text-navy-950">{formatMoney(partsBalance)}</span>
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <p className="text-xs text-slate-500">Estimated internal labour cost</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy-950">{labourCost !== null ? formatMoney(labourCost) : "Rate not configured"}</p>
            <p className="mt-1 text-xs text-slate-500">{repair.internalLabourRate !== null ? `Rate: ${formatMoney(repair.internalLabourRate)} per hour` : "Set an internal hourly rate in Admin Settings → Repair settings."}</p>
          </div>
          <div className="rounded-lg border border-surface-border bg-white p-3">
            <p className="text-xs text-slate-500">{repair.finalInvoice ? "Estimated contribution against invoices" : "Provisional contribution against quotation"}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy-950">{estimatedContribution !== null ? formatMoney(estimatedContribution) : "Incomplete"}</p>
            <p className="mt-1 text-xs text-slate-500">{totalRecordedCost !== null ? `Recorded parts and labour: ${formatMoney(totalRecordedCost)} · Basis: ${revenueBasisLabel.toLowerCase()}` : "Requires a configured labour rate and quotation."}</p>
          </div>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">Estimate uses the combined taxable value of all repair invoices when available. Until invoicing, the quotation-based figure is provisional. Uses recorded parts and configured labour rate. Excludes overheads, unlogged work and warranty costs. Not an accounting profit figure.</p>
      </section>

      <section className="rounded-xl border border-surface-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Invoice reconciliation</p>
            <h3 className="mt-1 text-base font-semibold text-navy-950">Final customer billing and receipts</h3>
          </div>
          {repair.finalInvoice ? <Badge variant={repair.finalInvoice.status === "paid" ? "success" : repair.finalInvoice.status === "partially_paid" ? "warning" : "info"}>Latest invoice #{repair.finalInvoice.document_number} · {repair.finalInvoice.invoice_count} invoice{repair.finalInvoice.invoice_count === 1 ? "" : "s"}</Badge> : <Badge variant="warning">No invoice issued</Badge>}
        </div>
        {repair.finalInvoice ? (
          <>
            {repair.latestQuotation ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted p-3 text-sm">
                <span className="text-slate-600">Quotation #{repair.latestQuotation.document_number} to invoice variance, before tax</span>
                <span className={repair.finalInvoice.latest_taxable_amount - repair.latestQuotation.taxable_amount >= 0 ? "font-semibold tabular-nums text-navy-950" : "font-semibold tabular-nums text-rose-700"}>
                  {formatMoney(repair.finalInvoice.latest_taxable_amount - repair.latestQuotation.taxable_amount)}
                </span>
              </div>
            ) : null}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-slate-500">Total invoiced before tax</p><p className="mt-1 font-semibold tabular-nums">{formatMoney(repair.finalInvoice.taxable_amount)}</p></div>
              <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-slate-500">Combined invoice total</p><p className="mt-1 font-semibold tabular-nums">{formatMoney(repair.finalInvoice.grand_total)}</p></div>
              <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-slate-500">Verified received</p><p className="mt-1 font-semibold tabular-nums">{formatMoney(repair.finalInvoice.paid)}</p></div>
              <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-slate-500">Refunded</p><p className="mt-1 font-semibold tabular-nums">{formatMoney(repair.finalInvoice.refunded)}</p></div>
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-surface-border pt-3 text-sm">
              <span className="font-medium text-navy-800">Net balance due after refunds</span>
              <span className="font-semibold tabular-nums">{formatMoney(repair.finalInvoice.outstanding)}</span>
            </div>
            {totalRecordedCost !== null ? (
              <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-medium text-navy-800">Total invoiced taxable amount less recorded parts and labour</span>
                <span className="font-semibold tabular-nums">{formatMoney(repair.finalInvoice.taxable_amount - totalRecordedCost)}</span>
              </div>
            ) : <p className="mt-3 text-xs text-slate-500">Cost comparison needs an approved internal labour rate.</p>}
            <p className="mt-2 text-xs leading-5 text-slate-500">Billing totals combine every invoice linked to this repair. The link opens the latest invoice. Payment figures include tax. Refunds increase the net balance due because refunded funds are no longer retained. Cost comparison uses taxable selling amounts before VAT and PPDA.</p>
            <a href={`/admin/documents/${repair.finalInvoice.id}`} className="mt-3 inline-flex text-sm font-semibold text-brand-700 transition hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30">Open latest invoice and transaction ledger</a>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-600">An invoice will appear here after an accepted repair quotation is converted into an invoice.</p>
        )}
      </section>

      <section aria-label="Repair status actions">
        <p className="mb-1 text-xs font-medium uppercase text-gray-500">Status</p>
        <div className="flex flex-wrap gap-2">
          {(NEXT_STATUS[repair.status] ?? []).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={s === "cancelled" ? "danger" : "outline"}
              isLoading={isPending}
              disabled={isPending}
              onClick={() => {
                if (s === "cancelled" || s === "completed") {
                  setStatusToConfirm(s);
                  return;
                }
                run(() => updateRepairStatusAction({ ticketId: repair.id, newStatus: s }));
              }}
            >
              {s.replace(/_/g, " ")}
            </Button>
          ))}
          {(NEXT_STATUS[repair.status] ?? []).length === 0 ? <span className="text-xs text-gray-500">Final status.</span> : null}
        </div>
        {statusToConfirm ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4" role="group" aria-label="Confirm repair status change">
            <h4 className="text-sm font-bold text-amber-950">Confirm {statusToConfirm.replace(/_/g, " ")}?</h4>
            <p className="mt-1 text-sm leading-5 text-amber-900">{statusToConfirm === "cancelled" ? "Cancel this repair ticket only after confirming the device has not been handed back or left in an active repair." : "Mark this repair as completed only after confirming the device is ready for handover."}</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" disabled={isPending} onClick={() => setStatusToConfirm(null)}>Go back</Button>
              <Button type="button" variant="danger" disabled={isPending} isLoading={isPending} onClick={() => run(async () => {
                const result = await updateRepairStatusAction({ ticketId: repair.id, newStatus: statusToConfirm });
                if (result.success) setStatusToConfirm(null);
                return result;
              })}>Confirm status change</Button>
            </div>
          </div>
        ) : null}
      </section>

      <div>
        <label htmlFor="repair-assigned-technician" className="mb-1 block text-xs font-medium uppercase text-gray-500">Assigned technician</label>
        <select
          id="repair-assigned-technician"
          defaultValue={repair.assigned_technician_id ?? ""}
          aria-label="Assigned technician"
          disabled={isPending}
          onChange={(e) => run(() => assignTechnicianAction({ ticketId: repair.id, technicianId: e.target.value || null }))}
          className="min-h-10 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
        >
          <option value="">Unassigned</option>
          {technicians.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name ?? t.id}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="repair-quote" className="mb-1 block text-xs font-medium uppercase text-gray-500">Quote</label>
        <div className="flex items-center gap-2">
          <input
            id="repair-quote"
            type="number"
            min="0"
            step="0.01"
            value={quote}
            disabled={isPending}
            onChange={(e) => setQuote(e.target.value)}
            className="min-h-10 w-36 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <Button size="sm" variant="outline" disabled={isPending || quote.trim() === "" || !Number.isFinite(Number(quote)) || Number(quote) < 0} isLoading={isPending} onClick={() => run(() => setRepairQuoteAction({ ticketId: repair.id, quoteAmount: Number(quote) }))}>
            Set quote
          </Button>
        </div>
      </div>

      <div>
        <label htmlFor="repair-update-note" className="mb-1 block text-xs font-medium uppercase text-gray-500">Add update</label>
        <textarea
          id="repair-update-note"
          value={note}
          disabled={isPending}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Diagnosis, progress note, etc."
          className="min-h-24 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
        />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{note.length}/1,000</span>
          <label className="flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" disabled={isPending} checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
            Internal only (never shown to customer)
          </label>
          <Button
            size="sm"
            isLoading={isPending}
            disabled={isPending || !note.trim()}
            onClick={() =>
              run(async () => {
                const result = await addRepairUpdateAction({ ticketId: repair.id, note, isInternal });
                if (result.success) setNote("");
                return result;
              })
            }
          >
            Add note
          </Button>
        </div>
      </div>

      <section aria-label="Repair status timeline" className="rounded-xl border border-surface-border bg-white p-4">
        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Status timeline</h4>
        {repair.statusHistory.length === 0 ? (
          <p role="status" className="text-sm text-slate-500">No status history is available. Apply the repair status-history migration to start recording transitions.</p>
        ) : (
          <ol className="space-y-3">
            {repair.statusHistory.map((entry) => (
              <li key={entry.id} className="flex gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-navy-950">
                    {entry.is_baseline ? "Baseline snapshot · " : entry.from_status ? entry.from_status.replace(/_/g, " ") + " → " : "Initial status · "}
                    {entry.to_status.replace(/_/g, " ")}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(entry.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                    {entry.changed_by_name ? " · " + entry.changed_by_name : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div>
        <p className="mb-2 text-xs font-medium uppercase text-gray-500">Notes &amp; history</p>
        <div aria-label="Repair notes and updates" className="space-y-2">
          {repair.updates.length === 0 ? <p role="status" className="text-sm text-slate-500">No repair updates have been recorded.</p> : repair.updates.map((u) => (
            <div key={u.id} className="rounded-card border border-surface-border p-2 text-sm">
              <div className="flex items-center gap-2">
                {u.is_internal ? <Badge variant="warning">Internal</Badge> : <Badge variant="success">Customer-visible</Badge>}
                <span className="text-xs text-gray-400">
                  {new Date(u.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                </span>
              </div>
              <p className="mt-1 text-gray-700">{u.note}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div>
        <p className="mb-2 text-xs font-medium uppercase text-gray-500">Technician work log</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label className="text-xs font-medium text-slate-600">Work date
            <input type="date" disabled={isPending} value={workLog.workDate} onChange={(e) => setWorkLog((v) => ({ ...v, workDate: e.target.value }))} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          </label>
          <label className="text-xs font-medium text-slate-600">Time spent (minutes)
            <input type="number" min="1" max="1440" step="1" disabled={isPending} value={workLog.durationMinutes} onChange={(e) => setWorkLog((v) => ({ ...v, durationMinutes: Number(e.target.value) }))} className="mt-1 min-h-10 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          </label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-3">Work performed
            <textarea aria-label="Work performed" rows={3} maxLength={2000} disabled={isPending} value={workLog.workPerformed} onChange={(e) => setWorkLog((v) => ({ ...v, workPerformed: e.target.value }))} placeholder="Record diagnosis, tests, repairs and results" className="mt-1 min-h-24 w-full rounded-lg border border-surface-border px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          </label>
        </div>
        <div className="mt-2 flex justify-end">
          <Button size="sm" isLoading={isPending} disabled={isPending || workLog.workPerformed.trim().length < 3 || !Number.isInteger(workLog.durationMinutes) || workLog.durationMinutes < 1 || workLog.durationMinutes > 1440 || !workLog.workDate} onClick={() => run(async () => { const result = await addRepairWorkLogAction({ ticketId: repair.id, ...workLog }); if (result.success) setWorkLog((v) => ({ ...v, workPerformed: "" })); return result; })}>Save work log</Button>
        </div>
        <div className="mt-3 space-y-2">
          {repair.workLogs.length === 0 ? <p className="text-sm text-slate-500">No technician work recorded yet.</p> : repair.workLogs.map((entry) => (
            <div key={entry.id} className="rounded-xl border border-surface-border p-3">
              <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500"><span>{entry.technician_name ?? "Technician"} · {entry.work_date}</span><span>{entry.duration_minutes} minutes</span></div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-navy-800">{entry.work_performed}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="mb-2 text-xs font-medium uppercase text-gray-500">Parts used</p>
        {repair.parts.length === 0 ? (
          <p className="text-sm text-gray-500">No parts recorded.</p>
        ) : (
          <div className="space-y-1">
            {repair.parts.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-card border border-surface-border p-2 text-sm">
                <span>
                  {p.part_name} × {p.quantity} — {formatMoney(p.cost * p.quantity)} total
                  {p.product_id ? (p.inventory_movement_id
                    ? <Badge variant="info" className="ml-2">Stock deducted</Badge>
                    : <Badge variant="warning" className="ml-2">Stock movement needs verification</Badge>) : <Badge variant="neutral" className="ml-2">Manual part</Badge>}
                </span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setPartToRemove({ id: p.id, name: p.part_name })}
                  className="min-h-11 rounded-lg px-3 text-xs font-semibold text-status-danger transition-colors hover:bg-red-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
        {partToRemove ? (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4" role="group" aria-label="Confirm part removal">
            <h4 className="text-sm font-bold text-rose-950">Remove {partToRemove.name}?</h4>
            <p className="mt-1 text-sm leading-5 text-rose-900">This removes the part from the repair record. Any linked stock return will be reconciled first.</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" disabled={isPending} onClick={() => setPartToRemove(null)}>Keep part</Button>
              <Button type="button" disabled={isPending} isLoading={isPending} className="border border-rose-700 bg-rose-700 text-white hover:bg-rose-800" onClick={() => run(async () => {
                const result = await removeRepairPartAction(partToRemove.id, repair.id);
                if (result.success) setPartToRemove(null);
                return result;
              })}>Remove part</Button>
            </div>
          </div>
        ) : null}
        <div className="mt-2 space-y-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">Link to stocked item (optional)</label>
            <select
              aria-label="Link repair part to stocked inventory item"
              value={stockInventoryId}
              disabled={isPending}
              onChange={(e) => {
                const selected = stockOptions.find((option) => option.inventory_id === e.target.value);
                setStockInventoryId(e.target.value);
                if (selected) {
                  setPartForm((current) => ({
                    ...current,
                    partName: selected.variant_name
                      ? `${selected.product_name} · ${selected.variant_name}`
                      : selected.product_name,
                  }));
                }
              }}
              className="min-h-11 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
            >
              <option value="">Non-stocked / manually recorded part</option>
              {stockOptions.map((option) => (
                <option key={option.inventory_id} value={option.inventory_id}>
                  {option.product_name}{option.variant_name ? ` · ${option.variant_name}` : ""} · {option.sku || "No SKU"} · {option.quantity_on_hand} available
                </option>
              ))}
            </select>
          </div>
          {selectedStockOption ? (
            <p className="text-xs text-amber-700">
              {selectedStockOption.quantity_on_hand} units currently available. Adding this part deducts the requested quantity from stock.
            </p>
          ) : null}
          <div className="flex flex-wrap items-end gap-2">
          <input
            aria-label="Part name"
            placeholder="Part name"
            disabled={isPending}
            value={partForm.partName}
            onChange={(e) => setPartForm((f) => ({ ...f, partName: e.target.value }))}
            className="min-h-10 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label="Part unit cost"
            placeholder="Unit cost"
            disabled={isPending}
            value={partForm.cost}
            onChange={(e) => setPartForm((f) => ({ ...f, cost: Number(e.target.value) }))}
            className="min-h-10 w-28 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <input
            type="number"
            min="1"
            step="1"
            aria-label="Part quantity"
            placeholder="Qty"
            disabled={isPending}
            value={partForm.quantity}
            onChange={(e) => setPartForm((f) => ({ ...f, quantity: Number(e.target.value) }))}
            className="min-h-10 w-24 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <Button
            size="sm"
            isLoading={isPending}
            disabled={isPending || !partForm.partName.trim() || !Number.isFinite(partForm.cost) || partForm.cost < 0 || !Number.isInteger(partForm.quantity) || partForm.quantity < 1 || Boolean(selectedStockOption && partForm.quantity > selectedStockOption.quantity_on_hand)}
            onClick={() =>
              run(async () => {
                if (!partForm.partName.trim()) return { success: false, error: "Part name is required." };
                const result = await addRepairPartAction({
                  ticketId: repair.id,
                  partName: partForm.partName,
                  cost: partForm.cost,
                  quantity: partForm.quantity,
                  productId: selectedStockOption?.product_id ?? null,
                  variantId: selectedStockOption?.variant_id ?? null,
                });
                if (result.success) {
                  setPartForm({ partName: "", cost: 0, quantity: 1 });
                  setStockInventoryId("");
                }
                return result;
              })
            }
          >
            Add part
          </Button>
          </div>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Stock-linked parts deduct inventory. Manual entries record labour or components not held in the catalogue.
        </p>
      </div>
    </div>
  );
}
