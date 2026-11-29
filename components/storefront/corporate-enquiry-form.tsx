"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { MalawiLocationSelect } from "@/components/forms/malawi-location-select";
import { submitCorporateEnquiryAction } from "./actions";
import { getOrCreateSubmissionKey, markSubmissionComplete, renewSubmissionKey } from "@/lib/client/submission-key";
import { trackInterestEvent } from "@/lib/client/customer-interest-analytics";

export function CorporateEnquiryForm() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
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
    setIsPending(true);
    try {
      submissionKey.current ??= getOrCreateSubmissionKey("corporate-enquiry");
      const result = await submitCorporateEnquiryAction({
        organisationName: formData.get("organisationName")?.toString() ?? "",
        contactPerson: formData.get("contactPerson")?.toString() ?? "",
        phone: formData.get("phone")?.toString() ?? "",
        email: formData.get("email")?.toString() ?? "",
        preferredContactMethod: formData.get("preferredContactMethod")?.toString() ?? "email",
        productsRequired: formData.get("productsRequired")?.toString() || undefined,
        quantity: formData.get("quantity")?.toString() || undefined,
        budget: formData.get("budget")?.toString() || undefined,
        deliveryLocation: formData.get("deliveryLocation")?.toString() || undefined,
        additionalRequirements: formData.get("additionalRequirements")?.toString() || undefined,
      }, submissionKey.current);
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
              <span aria-hidden="true" className="text-rose-600">
                *
              </span>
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
              <span aria-hidden="true" className="text-rose-600">
                *
              </span>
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
              <span aria-hidden="true" className="text-rose-600">
                *
              </span>
            </label>
            <input
              id="corporate-phone"
              name="phone"
              required
              type="tel"
              maxLength={30}
              autoComplete="tel"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-email" className="cc-form-label">
              Email address{" "}
              <span aria-hidden="true" className="text-rose-600">
                *
              </span>
            </label>
            <input
              id="corporate-email"
              name="email"
              type="email"
              maxLength={254}
              required
              autoComplete="email"
              className="cc-form-control"
            />
          </div>
        </div>
        <div className="cc-form-field sm:col-span-2">
          <p className="cc-form-label">Preferred response method</p>
          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700"><input type="radio" name="preferredContactMethod" value="email" defaultChecked className="accent-brand-700" /> Email</label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700"><input type="radio" name="preferredContactMethod" value="whatsapp" className="accent-brand-700" /> WhatsApp</label>
          </div>
          <p className="text-xs text-slate-500">Both contact details are requested for quotation records. We will use your selected channel first.</p>
        </div>
      </section>

      <section className="cc-form-section">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-800">02</p>
          <h3 className="mt-1 text-lg font-bold text-slate-950">Requirements</h3>
          <p className="mt-1 text-sm text-slate-600">
            Describe each item, including quantity, preferred brand and important specifications.
          </p>
        </div>
        <div className="cc-form-field">
          <label htmlFor="corporate-products" className="cc-form-label">
            Equipment or products required <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <textarea
            id="corporate-products"
            name="productsRequired"
            required
            minLength={5}
            rows={3}
            maxLength={1000}
            placeholder="e.g. 10 business laptops with 16GB RAM, 5 network printers, or a small office network setup"
            className="cc-form-control min-h-[132px] resize-y"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="cc-form-field">
            <label htmlFor="corporate-quantity" className="cc-form-label">
              Quantity
            </label>
            <input
              id="corporate-quantity"
              name="quantity"
              type="number"
              min={1}
              max={1000000}
              placeholder="e.g. 10"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-budget" className="cc-form-label">
              Budget (MWK, optional)
            </label>
            <input
              id="corporate-budget"
              name="budget"
              type="number"
              min={1}
              max={1000000000000}
              placeholder="e.g. 5000000"
              className="cc-form-control"
            />
          </div>
          <div className="cc-form-field">
            <label htmlFor="corporate-location" className="cc-form-label">
              Delivery location
            </label>
            <input
              id="corporate-location"
              name="deliveryLocation"
              maxLength={200}
              placeholder="e.g. Blantyre"
              className="cc-form-control"
            />
          </div>
        </div>
      </section>

      <section className="cc-form-section">
        <div className="cc-form-section-heading">
          <span className="cc-form-section-number">03</span>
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
