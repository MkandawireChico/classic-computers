"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { submitQuotationDecision } from "@/app/(storefront)/account/quotations/actions";

export function QuotationDecisionControls({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [decisionToConfirm, setDecisionToConfirm] = useState<"accepted" | "rejected" | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(decision: "accepted" | "rejected") {
    setError(null);
    setDecisionToConfirm(decision);
  }

  function confirmDecision() {
    if (!decisionToConfirm || pending) return;
    const decision = decisionToConfirm;
    setError(null);
    startTransition(async () => {
      try {
        const result = await submitQuotationDecision(documentId, decision, comment);
        if (!result.success) {
          setError(result.error);
          return;
        }
        setDecisionToConfirm(null);
        router.refresh();
      } catch {
        setError("Your response could not be submitted. Please try again.");
      }
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-surface-border bg-white p-4 sm:p-5">
      <div>
        <h2 className="font-bold text-navy-950">Respond to quotation</h2>
        <p className="mt-1 text-sm text-navy-700">Your response is recorded against this quotation and cannot be changed online.</p>
      </div>
      <label className="block text-sm font-medium text-navy-700">
        Comment (optional)
        <textarea value={comment} maxLength={1000} rows={3} onChange={(e) => setComment(e.target.value)} className="cc-form-control mt-1 min-h-[112px] resize-y" />
      </label>
      {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
      {decisionToConfirm ? (
        <div className={`rounded-2xl border p-4 ${decisionToConfirm === "accepted" ? "border-emerald-200 bg-emerald-50/70" : "border-rose-200 bg-rose-50/70"}`} role="group" aria-label="Confirm quotation response">
          <h3 className="text-sm font-bold text-slate-950">{decisionToConfirm === "accepted" ? "Accept this quotation?" : "Reject this quotation?"}</h3>
          <p className="mt-1 text-sm leading-5 text-slate-700">{decisionToConfirm === "accepted" ? "Your acceptance records agreement with the quoted work or supply. Our team will use your response to continue the order process." : "Your rejection will be recorded against this quotation. You will need to contact our team if you want to discuss revised terms."}</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDecisionToConfirm(null)}>Go back</Button>
            <Button type="button" disabled={pending} isLoading={pending} onClick={confirmDecision}>{decisionToConfirm === "accepted" ? "Confirm acceptance" : "Confirm rejection"}</Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending} isLoading={pending} onClick={() => decide("accepted")}>Accept quotation</Button>
        <Button type="button" disabled={pending} variant="outline" onClick={() => decide("rejected")}>Reject quotation</Button>
      </div>
    </section>
  );
}
