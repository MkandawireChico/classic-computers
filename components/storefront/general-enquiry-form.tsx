"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { submitGeneralEnquiryAction } from "./actions";
import {
  getOrCreateSubmissionKey,
  markSubmissionComplete,
  renewSubmissionKey,
} from "@/lib/client/submission-key";

export function GeneralEnquiryForm({ isAuthenticated, defaultName = "", defaultEmail = "" }: { isAuthenticated: boolean; defaultName?: string; defaultEmail?: string }) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [topic, setTopic] = useState("product");
  const submissionKey = useRef<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    const phone = formData.get("phone")?.toString().trim() ?? "";
    const email = formData.get("email")?.toString().trim() ?? "";
    if (!phone && !email) {
      setError("Enter a phone number or email address so we can reply.");
      return;
    }

    setIsPending(true);
    try {
      submissionKey.current ??= getOrCreateSubmissionKey("general-enquiry");
      const result = await submitGeneralEnquiryAction(
        {
          name: formData.get("name")?.toString() ?? "",
          phone: phone || undefined,
          email: email || undefined,
          topic: formData.get("topic")?.toString() ?? "other",
          message: formData.get("message")?.toString() ?? "",
        },
        submissionKey.current,
      );
      if (!result.success) {
        setError(result.error);
        return;
      }
      try {
        markSubmissionComplete("general-enquiry");
      } catch (storageError) {
        console.warn("Enquiry submission marker could not be saved:", storageError);
      }
      form.reset();
      setSubmitted(true);
    } catch {
      setError("We couldn't send your message. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  if (submitted) {
    return (
      <div className="cc-form-submit-bar space-y-4">
        <Alert variant="success" role="status" aria-live="polite" className="space-y-3">
          <p className="font-medium">Message sent</p>
          <p className="text-sm">
            Thanks — we've received your message
            {isAuthenticated
              ? " and you can see it any time under Enquiries in your account."
              : "."}
          </p>
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => {
            submissionKey.current = renewSubmissionKey("general-enquiry");
            setSubmitted(false);
          }}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isPending} className="space-y-6">\n      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Customer support</p><h2 className="mt-1 text-xl font-bold tracking-tight text-navy-950">Send us an enquiry</h2><p className="mt-1 text-sm leading-6 text-slate-600">Choose the topic and tell us what you need. Provide a phone number or email address so our team has a way to respond.</p></header>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      {/* Your Information Section */}
      <div className="cc-form-section space-y-5">
        <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">01 · Contact</p><h3 className="mt-1 text-base font-bold tracking-tight text-navy-950">Your information</h3></div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="enquiry-name" className="cc-form-label">
              Full name
            </label>
            <input
              id="enquiry-name"
              name="name"
              defaultValue={defaultName}
              disabled={isPending}
              required
              autoComplete="name"
              className="cc-form-control"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="enquiry-phone" className="cc-form-label">
              Phone number
            </label>
            <input
              id="enquiry-phone"
              name="phone"
              disabled={isPending}
              type="tel"
              autoComplete="tel"
              aria-describedby="enquiry-contact-requirement"
              placeholder="+265..."
              className="cc-form-control"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="enquiry-email" className="cc-form-label">
            Email address
          </label>
          <input
            id="enquiry-email"
            name="email"
            defaultValue={defaultEmail}
            disabled={isPending}
            type="email"
            autoComplete="email"
            aria-describedby="enquiry-contact-requirement"
            placeholder="your@email.com"
            className="cc-form-control"
          />
          <p id="enquiry-contact-requirement" className="text-sm text-slate-500">
            Enter a phone number or email address so we can reply. At least one is required.
          </p>
        </div>
      </div>

      {/* Enquiry Details Section */}
      <div className="cc-form-section space-y-5">
        <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">02 · Message</p><h3 className="mt-1 text-base font-bold tracking-tight text-navy-950">Enquiry details</h3><p className="mt-1 text-sm text-slate-600">Select the closest topic and include enough detail for our team to assist.</p></div>
        <fieldset disabled={isPending} className="space-y-3">
          <legend className="cc-form-label">What do you need help with?</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              ["product", "Product advice", "Help choosing a computer or accessory"],
              ["stock", "Stock and availability", "Check whether an item is available"],
              ["pricing", "Pricing", "Ask about prices or a quotation"],
              ["rental", "Equipment rental", "Ask about laptop and equipment rentals"],
              ["corporate", "Business and institutional supply", "Bulk orders and procurement"],
              ["repair", "Repairs and technical support", "Get help with a device problem"],
              ["order_assistance", "Order support", "Help with an existing order"],
              ["other", "Something else", "A question outside these topics"],
            ].map(([value, title, description]) => (
              <label key={value} className={`flex min-h-[76px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${topic === value ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700/15" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                <input type="radio" name="topic" value={value} checked={topic === value} onChange={() => setTopic(value ?? "")} className="mt-1 h-4 w-4 shrink-0 accent-brand-700" />
                <span className="min-w-0"><span className="block text-sm font-bold text-slate-900">{title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="space-y-2">
          <label htmlFor="enquiry-message" className="cc-form-label">
            Message
          </label>
          <textarea
            id="enquiry-message"
            name="message"
            disabled={isPending}
            required
            rows={5}
            maxLength={2000}
            placeholder="How can we help you?"
            className="cc-form-control min-h-[150px] resize-y"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-4">
        <Button
          type="submit"
          isLoading={isPending}
          className="min-h-12 w-full rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-800"
          disabled={isPending}
        >
          Send Message
        </Button>
      </div>
    </form>
  );
}
