"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateGeneralEnquiryStatusAction, updateGeneralEnquiryNotesAction } from "@/app/admin/enquiries/actions";
import type { AdminGeneralEnquiry } from "@/lib/data/admin/enquiries";

const STATUSES = ["new", "read", "responded", "closed"];

function renderEnquiryMessage(message: string) {
  const productUrl = /(https:\/\/classiccomputers\.mw\/product\/[a-z0-9-]+)/g;
  return message.split(productUrl).map((part, index) => {
    const match = part.match(/^https:\/\/classiccomputers\.mw\/product\/([a-z0-9-]+)$/);
    return match ? (
      <Link key={`${match[1]}-${index}`} href={`/product/${match[1]}`} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 underline">
        View product
      </Link>
    ) : part;
  });
}

export function GeneralEnquiryRow({ enquiry }: { enquiry: AdminGeneralEnquiry }) {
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
        const result = await updateGeneralEnquiryStatusAction({ id: enquiry.id, status });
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
        const result = await updateGeneralEnquiryNotesAction({ id: enquiry.id, notes });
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
          <span className="break-words font-medium text-navy-950">{enquiry.name}</span>
          <span className="ml-2 text-xs capitalize text-slate-500">{enquiry.topic}</span>
        </div>
        <select
          value={enquiry.status}
          aria-label={`Status for enquiry from ${enquiry.name}`}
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
      {actionError ? <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{actionError}</p> : null}
      {notesSaved ? <p role="status" className="mt-2 text-xs font-medium text-emerald-700">Internal notes saved.</p> : null}
      <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">{renderEnquiryMessage(enquiry.message)}</p>
      <p className="mt-1 break-words text-xs text-slate-400">
        {enquiry.phone ?? ""} {enquiry.email ?? ""} ·{" "}
        {new Date(enquiry.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}
      </p>
      <button type="button" onClick={() => { setActionError(null); setNotesSaved(false); setShowNotes((v) => !v); }} aria-expanded={showNotes} className="mt-2 min-h-11 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-blue-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
        {showNotes ? "Hide" : "Internal notes"}
      </button>
      {showNotes ? (
        <div className="mt-1 flex gap-2">
          <textarea maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={isPending} rows={3} aria-label="Internal enquiry notes" className="min-h-20 min-w-0 flex-1 rounded-card border border-surface-border bg-white px-3 py-2 text-xs text-navy-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60" />
          <button type="button" disabled={isPending} onClick={saveNotes} className="min-h-10 self-start rounded-card border border-surface-border bg-white px-3 text-xs font-semibold text-navy-900 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}
