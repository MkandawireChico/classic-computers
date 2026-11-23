import Image from "next/image";
import Link from "next/link";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

const OFFERINGS = [
  { number: "01", title: "Equipment supply", detail: "Computers and ICT equipment for teams and organisations." },
  { number: "02", title: "Quotation requests", detail: "Share your requirements with our team for a tailored quotation." },
  { number: "03", title: "Institutional requirements", detail: "Discuss equipment quantities, specifications and delivery requirements for your organisation." },
];

export async function CorporateSupplySection() {
  const promoMedia = await getSiteMedia("corporate_promo", 4);

  return (
    <section aria-labelledby="corporate-supply-heading" className="border-y border-slate-200 bg-white">
      <div className="section-shell grid gap-8 py-12 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-14 lg:py-[4.5rem]">
        <div>
          <p className="section-kicker">For businesses and institutions</p>
          <h2 id="corporate-supply-heading" className="section-heading mt-4 max-w-xl">ICT supply for your organisation.</h2>
          <p className="section-description mt-5">
            Tell us which computers and equipment your organisation needs. Our team will review your requirements and respond with the next steps.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link href="/corporate/enquire" className="cc-button-primary">Request a quotation <span aria-hidden="true">↗</span></Link>
            <Link href="/contact" className="cc-button-secondary">Contact our team</Link>
          </div>
        </div>

        <div className="space-y-6">
          {promoMedia.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {promoMedia.slice(0, 4).map((item, index) => (
                <div key={item.id} className={"relative overflow-hidden rounded-2xl bg-slate-100 " + (index === 0 ? "col-span-2 aspect-[16/8]" : "aspect-[4/3]")}>
                  <Image src={getPublicStorageUrl("site-media", item.storage_path)} alt={item.alt_text} fill sizes="(max-width: 1023px) 100vw, 40vw" className="object-cover transition-transform duration-700 hover:scale-[1.03]" />
                </div>
              ))}
            </div>
          ) : null}
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {OFFERINGS.map((item) => (
              <div key={item.number} className="grid grid-cols-[38px_1fr] gap-3 py-4 first:pt-2 last:pb-2">
                <span className="pt-1 font-mono text-xs font-bold text-brand-700">{item.number}</span>
                <div>
                  <h3 className="text-base font-bold text-navy-950">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
