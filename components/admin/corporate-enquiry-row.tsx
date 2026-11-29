"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [notesSaved, setNotesSaved] = useState(false);

  function updateStatus(status: string) {
    setActionError(null);
    startTransition(async () => {
      try {
        const result = await updateCorporateEnquiryStatusAction({ id: enquiry.id, status });
        if (!result.success) {
          setActionError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setActionError("Could not update enquiry status. Please try again.");
      }
    });
  }

  function saveNotes() {
    setActionError(null);
    setNotesSaved(false);
    startTransition(async () => {
      try {
        const result = await updateCorporateEnquiryNotesAction({ id: enquiry.id, notes });
        if (!result.success) {
          setActionError(result.error);
          return;
        }
        setNotesSaved(true);
        router.refresh();
      } catch {
        setActionError("Could not save internal notes. Please try again.");
      }
    });
  }

  return (
    <div aria-busy={isPending} className="border-b border-surface-border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="break-words font-medium text-navy-950">{enquiry.organisation_name}</span>
          <span className="ml-2 break-words text-xs text-slate-500">{enquiry.contact_person}</span>
        </div>
        <select
          value={enquiry.status}
          aria-label={`Status for enquiry from ${enquiry.organisation_name}`}
          onChange={(e) => updateStatus(e.target.value)}
          disabled={isPending}
          className="cc-form-control min-h-10 max-w-48 text-xs"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      {actionError ? <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{actionError}</p> : null}
      {notesSaved ? <p role="status" className="mt-2 text-xs font-medium text-emerald-700">Internal notes saved.</p> : null}
      {enquiry.equipment_items?.length ? <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-3">{enquiry.equipment_items.map((item, index) => <div key={index} className="text-xs text-slate-700"><span className="font-semibold">{item.quantity} × {item.item}</span>{item.specifications ? <span className="text-slate-500"> · {item.specifications}</span> : null}</div>)}</div> : enquiry.products_required ? <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">{enquiry.products_required}</p> : null}
      {enquiry.supporting_document_name ? (
        <div className="mt-2">
          {enquiry.supporting_document_url
            ? <a href={enquiry.supporting_document_url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-brand-800 hover:bg-brand-50">Download supporting file · {enquiry.supporting_document_name}</a>
            : <p className="text-xs text-amber-700">Supporting file link unavailable. Refresh the enquiry list.</p>}
        </div>
      ) : null}
      <p className="mt-1 break-words text-xs text-slate-400">
        {enquiry.phone ?? "No phone supplied"} · {enquiry.email ?? "No email supplied"} · Reply by {enquiry.preferred_contact_method === "whatsapp" ? "WhatsApp" : "email"}
        {enquiry.quantity ? ` · Qty ${enquiry.quantity}` : ""}
        {enquiry.budget ? ` · Budget ${formatMoney(enquiry.budget)}` : ""}
        {enquiry.delivery_location ? ` · ${enquiry.delivery_location}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
      <Link href={`/admin/documents/new?enquiryId=${encodeURIComponent(enquiry.id)}`} className="inline-flex min-h-10 items-center rounded-md border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-800 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Prepare quotation</Link>
      <button type="button" onClick={() => { setActionError(null); setNotesSaved(false); setShowNotes((v) => !v); }} aria-expanded={showNotes} className="mt-2 min-h-11 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-blue-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
        {showNotes ? "Hide" : "Internal notes"}
      </button>
      </div>
      {showNotes ? (
        <div className="mt-1 flex gap-2">
          <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={isPending} rows={3} aria-label="Internal corporate enquiry notes" className="cc-form-control min-h-20 min-w-0 flex-1 text-xs resize-y" />
          <button type="button" disabled={isPending} onClick={saveNotes} className="min-h-10 self-start rounded-card border border-surface-border bg-white px-3 text-xs font-semibold text-navy-900 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}
