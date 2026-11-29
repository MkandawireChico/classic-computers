import type { Metadata } from "next";
import { CorporateEnquiryForm } from "@/components/storefront/corporate-enquiry-form";
import { getSiteMedia } from "@/lib/data/site-media";
import { SiteMediaGallery } from "@/components/storefront/site-media-gallery";

export const metadata: Metadata = {
  title: "Corporate Enquiry",
  robots: { index: false },
};

export default async function CorporateEnquiryPage() {
  const corporateMedia = await getSiteMedia("corporate_promo", 4);

  return (
    <main className="cc-form-page"><div className="section-shell pb-12 pt-3 sm:pb-16 sm:pt-4">
      <header className={"relative isolate overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white px-6 py-10 text-slate-950 shadow-[0_24px_70px_-42px_rgba(9,20,38,0.3)] sm:px-10 sm:py-14 " + (corporateMedia.length > 0 ? "grid items-center gap-7 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10" : "")}>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
          Corporate ICT supply
        </p>
        <h1 className="mt-3 text-balance text-3xl font-extrabold leading-tight text-slate-950 sm:text-4xl">
          Tell us what your organisation needs
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Share your equipment requirements and our team will review your enquiry and follow up.
          Submitting this form is a request for a quote, not a confirmed order.
        </p>
        {corporateMedia.length > 0 ? <SiteMediaGallery items={corporateMedia} priority sizes="(max-width: 1023px) 100vw, 42vw" /> : null}
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.7fr)] lg:gap-8">
        <section
          aria-labelledby="corporate-enquiry-form-title"
          className="cc-form-panel"
        >
          <div className="mb-7 border-b border-slate-200 pb-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-800">
              Your enquiry
            </p>
            <h2
              id="corporate-enquiry-form-title"
              className="mt-2 text-2xl font-extrabold text-slate-950"
            >
              Request a quotation
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Required fields are marked. Add as much detail as you have available.
            </p>
          </div>
          <CorporateEnquiryForm />
        </section>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <section className="cc-form-aside-card">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">
              Helpful to include
            </p>
            <h2 className="mt-2 text-xl font-bold text-slate-950">Make your request clear</h2>
            <ul className="mt-5 space-y-4">
              {[
                ["Equipment", "Product types, preferred models, or specifications."],
                ["Quantity", "List each product separately with its quantity and specifications."],
                ["Delivery", "The location relevant to your request."],
                ["Budget", "An optional budget indication, if available."],
              ].map(([title, detail], index) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-emerald-800 shadow-sm">
                    0{index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="rounded-2xl border border-brand-100 bg-brand-50 p-5 sm:p-6">
            <p className="text-sm font-bold text-amber-950">What happens next?</p>
            <p className="mt-2 text-sm leading-relaxed text-amber-900">
              Your details are recorded as a corporate enquiry. Our team will follow up about
              availability, pricing, and any next steps.
            </p>
          </div>
        </aside>
      </div>
    </div>
    </main>
  );
}
