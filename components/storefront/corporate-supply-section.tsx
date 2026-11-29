import Image from "next/image";
import Link from "next/link";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

const OFFERINGS = [
  { number: "01", title: "Equipment supply", detail: "Computers and ICT equipment for teams and organisations." },
  { number: "02", title: "Quotation requests", detail: "Share your requirements with our team for a tailored quotation." },
  { number: "03", title: "Institutional requirements", detail: "Discuss quantities, specifications and delivery requirements." },
];

export async function CorporateSupplySection() {
  const promoMedia = await getSiteMedia("corporate_promo", 4);

  return (
    <section aria-labelledby="corporate-supply-heading" className="relative isolate overflow-hidden bg-navy-950 text-white">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-full bg-[radial-gradient(ellipse_at_100%_50%,rgba(22,139,206,0.24),transparent_58%)] lg:w-3/5" />
      <div className="section-shell grid gap-10 py-14 sm:py-[4.5rem] lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16 lg:py-24">
        <div className="max-w-xl">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">For organisations</p>
          <h2 id="corporate-supply-heading" className="mt-5 text-[clamp(2.4rem,4.3vw,4rem)] font-bold leading-[1.02] tracking-[-0.065em] text-white">
            Technology supply for work at scale.
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">
            Planning an office setup, equipment refresh or institutional purchase? Tell us what your organisation needs and request a quotation from our team.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/corporate/enquire" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-cyan-300 px-6 py-3 text-sm font-extrabold text-navy-950 transition-all hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950">
              Request a quotation <span aria-hidden="true">↗</span>
            </Link>
            <Link href="/contact" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-6 py-3 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950">
              Contact our team
            </Link>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6">
            {OFFERINGS.map((item) => (
              <div key={item.number} className="grid grid-cols-[36px_1fr] gap-3 border-b border-white/10 py-4 last:border-0">
                <span className="pt-1 font-mono text-[10px] font-bold tracking-[0.15em] text-cyan-300">{item.number}</span>
                <div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {promoMedia.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {promoMedia.slice(0, 4).map((item, index) => (
              <div key={item.id} className={"relative overflow-hidden rounded-2xl bg-white/10 " + (index === 0 ? "col-span-2 aspect-[16/8]" : "aspect-[4/3]")}>
                <Image src={getPublicStorageUrl("site-media", item.storage_path)} alt={item.alt_text} fill sizes="(max-width: 1023px) 100vw, 48vw" className="object-cover transition-transform duration-700 hover:scale-[1.035]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="relative flex min-h-[320px] items-end overflow-hidden rounded-[1.75rem] border border-white/15 bg-[radial-gradient(ellipse_at_70%_25%,rgba(59,181,242,0.32),transparent_35%),linear-gradient(145deg,#192b43,#091426)] p-7 sm:min-h-[440px] sm:p-10">
            <div aria-hidden="true" className="absolute -right-10 -top-10 h-72 w-72 rounded-full border border-white/15" />
            <div aria-hidden="true" className="absolute -right-2 top-0 h-56 w-56 rounded-full border border-white/10" />
            <div className="relative max-w-sm">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-cyan-300">Classic Computers</p>
              <p className="mt-3 text-3xl font-bold leading-tight tracking-[-0.045em] text-white">A practical technology partner for your organisation.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
