"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/format/money";
import { updateCorporateEnquiryStatusAction, updateCorporateEnquiryNotesAction } from "@/app/admin/enquiries/actions";
import type { AdminCorporateEnquiry } from "@/lib/data/admin/enquiries";

const STATUSES = ["new", "contacted", "quoted", "negotiating", "approved", "completed", "cancelled"];

export function CorporateEnquiryRow({ enquiry }: { enquiry: AdminCorporateEnquiry }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState(enquiry.internal_notes ?? "");
  const [showNotes, setShowNotes] = useState(false);

  function updateStatus(status: string) {
    startTransition(async () => {
      await updateCorporateEnquiryStatusAction({ id: enquiry.id, status });
      router.refresh();
    });
  }

  function saveNotes() {
    startTransition(async () => {
      await updateCorporateEnquiryNotesAction({ id: enquiry.id, notes });
      router.refresh();
    });
  }

  return (
    <div className="border-b border-surface-border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-medium text-navy-950">{enquiry.organisation_name}</span>
          <span className="ml-2 text-xs text-slate-500">{enquiry.contact_person}</span>
        </div>
        <select
          value={enquiry.status}
          aria-label={`Status for enquiry from ${enquiry.organisation_name}`}
          onChange={(e) => updateStatus(e.target.value)}
          disabled={isPending}
          className="min-h-10 max-w-full rounded-card border border-surface-border bg-white px-3 py-2 text-xs text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      {enquiry.products_required ? <p className="mt-1 text-slate-600">{enquiry.products_required}</p> : null}
      <p className="mt-1 text-xs text-slate-400">
        {enquiry.phone} · {enquiry.email}
        {enquiry.quantity ? ` · Qty ${enquiry.quantity}` : ""}
        {enquiry.budget ? ` · Budget ${formatMoney(enquiry.budget)}` : ""}
        {enquiry.delivery_location ? ` · ${enquiry.delivery_location}` : ""}
      </p>
      <button type="button" onClick={() => setShowNotes((v) => !v)} aria-expanded={showNotes} className="mt-2 min-h-9 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-blue-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
        {showNotes ? "Hide" : "Internal notes"}
      </button>
      {showNotes ? (
        <div className="mt-1 flex gap-2">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} disabled={isPending} rows={3} aria-label="Internal corporate enquiry notes" className="min-h-20 min-w-0 flex-1 rounded-card border border-surface-border bg-white px-3 py-2 text-xs text-navy-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          <button type="button" disabled={isPending} onClick={saveNotes} className="min-h-10 self-start rounded-card border border-surface-border bg-white px-3 text-xs font-semibold text-navy-900 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}
