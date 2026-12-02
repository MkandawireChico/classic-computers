"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { MalawiLocationSelect } from "@/components/forms/malawi-location-select";
import { submitCorporateEnquiryAction } from "./actions";
import { getOrCreateSubmissionKey, markSubmissionComplete, renewSubmissionKey } from "@/lib/client/submission-key";
import { trackInterestEvent } from "@/lib/client/customer-interest-analytics";

type EquipmentLine = { id: number; item: string; quantity: string; specifications: string };

export function CorporateEnquiryForm() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [preferredContactMethod, setPreferredContactMethod] = useState<"email" | "whatsapp">("email");
  const [equipmentLines, setEquipmentLines] = useState<EquipmentLine[]>([{ id: 1, item: "", quantity: "1", specifications: "" }]);
  const nextEquipmentLineId = useRef(2);
  const submissionKey = useRef<string | null>(null);
  const startedEventSent = useRef(false);

  useEffect(() => {
    if (startedEventSent.current) return;
    startedEventSent.current = true;
    trackInterestEvent({ name: "quotation_request_started" });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    const formData = new FormData(event.currentTarget);
    const attachmentValue = formData.get("supportingDocument");
    const supportingDocument = attachmentValue instanceof File && attachmentValue.size > 0 ? attachmentValue : undefined;
    if (supportingDocument && supportingDocument.size > 10 * 1024 * 1024) {
      setError("The supporting document must be 10 MB or smaller.");
      return;
    }
    const completedLines = equipmentLines.filter((line) => line.item.trim());
    if (completedLines.length === 0) {
      setError("Add at least one equipment or product line.");
      return;
    }
    const productsRequired = completedLines.map((line, index) => `${index + 1}. ${line.item.trim()} | Quantity: ${line.quantity}${line.specifications.trim() ? ` | Specifications: ${line.specifications.trim()}` : ""}`).join("\n");
    const totalQuantity = completedLines.reduce((total, line) => total + Number(line.quantity || 0), 0);
    if (totalQuantity > 1000000) {
      setError("The combined quantity must not exceed 1,000,000 units.");
      return;
    }
    if (productsRequired.length > 4000) {
      setError("Your equipment schedule is too long. Shorten the specifications and try again.");
      return;
    }
    setIsPending(true);
    try {
      submissionKey.current ??= getOrCreateSubmissionKey("corporate-enquiry");
      const result = await submitCorporateEnquiryAction({
        organisationName: formData.get("organisationName")?.toString() ?? "",
        contactPerson: formData.get("contactPerson")?.toString() ?? "",
        phone: formData.get("phone")?.toString() ?? "",
        email: formData.get("email")?.toString() ?? "",
        preferredContactMethod: formData.get("preferredContactMethod")?.toString() ?? "email",
        productsRequired,
        equipmentItems: completedLines.map((line) => ({ item: line.item.trim(), quantity: Number(line.quantity), specifications: line.specifications.trim() })),
        quantity: String(totalQuantity),
        budget: formData.get("budget")?.toString() || undefined,
        deliveryLocation: formData.get("deliveryLocation")?.toString() || undefined,
        additionalRequirements: formData.get("additionalRequirements")?.toString() || undefined,
      }, submissionKey.current, supportingDocument);
      if (!result.success) {
        setError(result.error);
        return;
      }
      try {
        trackInterestEvent({ name: "quotation_request_submitted" });
      } catch (analyticsError) {
        console.warn("Quotation analytics could not be recorded:", analyticsError);
      }
      try {
        markSubmissionComplete("corporate-enquiry");
      } catch (storageError) {
        console.warn("Quotation submission marker could not be saved:", storageError);
      }
      setSubmitted(true);
    } catch (submitError) {
      console.error("Corporate enquiry submission failed:", submitError);
      setError("We couldn't submit your enquiry. Please check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4">
        <Alert variant="success" role="status" aria-live="polite" className="space-y-3">
          <p className="font-medium">Corporate enquiry submitted</p>
          <p className="text-sm">
            Thank you — your corporate enquiry has been received. Our team will follow up using the
            contact details you provided.
          </p>
        </Alert>
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => {
          submissionKey.current = renewSubmissionKey("corporate-enquiry");
          nextEquipmentLineId.current = 2;
          setEquipmentLines([{ id: 1, item: "", quantity: "1", specifications: "" }]);
          setPreferredContactMethod("email");
          setSubmitted(false);
        }}>
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isPending} className="space-y-7">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      <fieldset disabled={isPending} className="space-y-6 disabled:opacity-70">
      <section className="cc-form-section">
        <div className="cc-form-section-heading">
          <span className="cc-form-section-number">01</span>
          <div><h3 className="cc-form-section-title">Organisation and contact</h3><p className="cc-form-section-description">Who is requesting the quotation, and how should our team respond?</p></div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="cc-form-field">
            <label htmlFor="corporate-organisation" className="cc-form-label">
              Organisation name{" "}
              <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="corporate-organisation"
              name="organisationName"
              required
              maxLength={160}
              autoComplete="organization"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-contact" className="cc-form-label">
              Contact person{" "}
              <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="corporate-contact"
              name="contactPerson"
              required
              maxLength={120}
              autoComplete="name"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-phone" className="cc-form-label">
              Phone number{" "}
              {preferredContactMethod === "whatsapp" ? <span aria-hidden="true" className="text-rose-600">*</span> : <span className="text-slate-400">(optional)</span>}
            </label>
            <input
              id="corporate-phone"
              name="phone"
              required={preferredContactMethod === "whatsapp"}
              type="tel"
              maxLength={30}
              autoComplete="tel"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-email" className="cc-form-label">
              Email address{" "}
              {preferredContactMethod === "email" ? <span aria-hidden="true" className="text-rose-600">*</span> : <span className="text-slate-400">(optional)</span>}
            </label>
            <input
              id="corporate-email"
              name="email"
              type="email"
              maxLength={254}
              required={preferredContactMethod === "email"}
              autoComplete="email"
              className="cc-form-control"
            />
          </div>
        </div>
        <div className="cc-form-field sm:col-span-2">
          <p className="cc-form-label">Preferred response method</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className={`flex min-h-[88px] cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${preferredContactMethod === "email" ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700/15" : "border-slate-200 bg-white hover:border-slate-300"}`}>
              <input type="radio" name="preferredContactMethod" value="email" checked={preferredContactMethod === "email"} onChange={() => setPreferredContactMethod("email")} className="mt-1 h-4 w-4 accent-brand-700" />
              <span><span className="block text-sm font-bold text-slate-900">Email</span><span className="mt-1 block text-xs leading-5 text-slate-500">Receive your quotation and follow-up by email.</span></span>
            </label>
            <label className={`flex min-h-[88px] cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${preferredContactMethod === "whatsapp" ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700/15" : "border-slate-200 bg-white hover:border-slate-300"}`}>
              <input type="radio" name="preferredContactMethod" value="whatsapp" checked={preferredContactMethod === "whatsapp"} onChange={() => setPreferredContactMethod("whatsapp")} className="mt-1 h-4 w-4 accent-brand-700" />
              <span><span className="block text-sm font-bold text-slate-900">WhatsApp</span><span className="mt-1 block text-xs leading-5 text-slate-500">Get a response through your WhatsApp number.</span></span>
            </label>
          </div>
          <p className="text-xs leading-5 text-slate-500">We require the contact detail for your selected method. Add the other detail if you want an alternative way for our team to reach you.</p>
        </div>
      </section>

      <section className="cc-form-section">
        <div className="cc-form-section-heading">
          <span className="cc-form-section-number">02</span>
          <div>
            <h3 className="cc-form-section-title">Equipment schedule</h3>
            <p className="cc-form-section-description">Add each requested product separately, with its quantity and specifications.</p>
          </div>
        </div>
        <div className="space-y-4">
          {equipmentLines.map((line, index) => (
            <div key={line.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-slate-900">Item {index + 1}</p>
                {equipmentLines.length > 1 ? (
                  <button type="button" onClick={() => setEquipmentLines((current) => current.filter((entry) => entry.id !== line.id))} className="min-h-9 rounded-lg px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">Remove item</button>
                ) : null}
              </div>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
                <div className="cc-form-field">
                  <label htmlFor={`corporate-item-${line.id}`} className="cc-form-label">Product or equipment <span className="text-rose-600">*</span></label>
                  <input id={`corporate-item-${line.id}`} value={line.item} onChange={(event) => setEquipmentLines((current) => current.map((entry) => entry.id === line.id ? { ...entry, item: event.target.value } : entry))} required maxLength={120} placeholder="e.g. Business laptop, network switch, printer" className="cc-form-control" />
                </div>
                <div className="cc-form-field">
                  <label htmlFor={`corporate-quantity-${line.id}`} className="cc-form-label">Quantity <span className="text-rose-600">*</span></label>
                  <input id={`corporate-quantity-${line.id}`} type="number" inputMode="numeric" min={1} max={1000000} required value={line.quantity} onChange={(event) => setEquipmentLines((current) => current.map((entry) => entry.id === line.id ? { ...entry, quantity: event.target.value } : entry))} className="cc-form-control" />
                </div>
              </div>
              <div className="cc-form-field mt-4">
                <label htmlFor={`corporate-specs-${line.id}`} className="cc-form-label">Brand, model or specifications (optional)</label>
                <textarea id={`corporate-specs-${line.id}`} value={line.specifications} onChange={(event) => setEquipmentLines((current) => current.map((entry) => entry.id === line.id ? { ...entry, specifications: event.target.value } : entry))} maxLength={240} rows={2} placeholder="Preferred brand, model number, processor, memory, storage or other requirements" className="cc-form-control min-h-[88px] resize-y" />
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" disabled={equipmentLines.length >= 8} onClick={() => setEquipmentLines((current) => [...current, { id: nextEquipmentLineId.current++, item: "", quantity: "1", specifications: "" }])} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50">+ Add another item</button>
            <p className="text-sm font-semibold text-slate-600">Total units: {equipmentLines.reduce((total, line) => total + (Number(line.quantity) || 0), 0)}</p>
          </div>
          <p className="text-xs leading-5 text-slate-500">Add up to eight items. Our team will check catalogue matches, stock and pricing when preparing your quotation.</p>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="cc-form-field">
            <label htmlFor="corporate-budget" className="cc-form-label">Budget (MWK, optional)</label>
            <input id="corporate-budget" name="budget" type="number" min={1} max={1000000000000} placeholder="e.g. 5000000" className="cc-form-control" />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-location" className="cc-form-label">Delivery district / city</label>
            <MalawiLocationSelect id="corporate-location" name="deliveryLocation" className="cc-form-control" placeholder="Select delivery district or city" />
          </div>
        </div>
      </section>

      <section className="cc-form-section">
        <div className="cc-form-section-heading">
          <span className="cc-form-section-number">03</span>
          <div><h3 className="cc-form-section-title">Supporting documents</h3><p className="cc-form-section-description">Attach a tender, equipment schedule or specification sheet if your organisation has one.</p></div>
        </div>
        <div className="cc-form-field">
          <label htmlFor="corporate-supporting-document" className="cc-form-label">Upload a supporting file <span className="text-slate-400">(optional)</span></label>
          <input
            id="corporate-supporting-document"
            name="supportingDocument"
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            disabled={isPending}
            className="cc-form-control file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-800"
          />
          <p className="text-xs leading-5 text-slate-500">PDF, Word, Excel or CSV. Maximum file size: 10 MB. Upload only documents relevant to this quotation request.</p>
        </div>
      </section>

      <section className="cc-form-section">
        <div className="cc-form-section-heading">
          <span className="cc-form-section-number">04</span>
          <div><h3 className="cc-form-section-title">Delivery and additional details</h3><p className="cc-form-section-description">Choose the delivery district or city. Add the specific area, delivery point and timing in the details below.</p></div>
        </div>
        <div className="cc-form-field">
          <label htmlFor="corporate-additional" className="cc-form-label">
            Additional requirements (optional)
          </label>
          <textarea
            id="corporate-additional"
            name="additionalRequirements"
            rows={3}
            maxLength={1000}
            placeholder="Add the specific area, street, delivery point, installation needs or other requirements."
            className="cc-form-control min-h-[112px] resize-y"
          />
        </div>
      </section>

      </fieldset>

      <div className="cc-form-submit-bar space-y-3">
        <Button
          type="submit"
          isLoading={isPending}
          className="min-h-12 w-full rounded-xl bg-[#123653] text-sm font-extrabold shadow-sm transition-colors hover:bg-brand-800"
          disabled={isPending}
        >
          Send corporate enquiry
        </Button>
        <Link
          href="/corporate"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100"
        >
          Cancel and return to corporate
        </Link>
      </div>
    </form>
  );
}
