import Image from "next/image";
import Link from "next/link";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

const SERVICES = [
  {
    number: "01",
    placement: "rental" as const,
    href: "/rentals",
    title: "Laptop rentals",
    description: "Ask our team about equipment availability, rental periods and pricing.",
    action: "Explore rentals",
    icon: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.6" /><path d="M2 21h20l-2-4H4l-2 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
  },
  {
    number: "02",
    placement: "repair" as const,
    href: "/repairs",
    title: "Repairs & support",
    description: "Submit a repair request and follow your ticket through the service process.",
    action: "Book a repair",
    icon: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  },
  {
    number: "03",
    placement: null,
    href: "/student-deals",
    title: "Student deals",
    description: "Visit the student deals page for verification information and current offers.",
    action: "View student deals",
    icon: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true"><path d="m2 9 10-6 10 6-10 6L2 9Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M6 12v5c3.5 3 8.5 3 12 0v-5M22 9v7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>,
  },
];

export async function ServicesSection() {
  const [rentalMedia, repairMedia] = await Promise.all([
    getSiteMedia("rental_promo", 4),
    getSiteMedia("repair_promo", 4),
  ]);
  const mediaByPlacement = { rental: rentalMedia, repair: repairMedia };

  return (
    <section aria-labelledby="services-heading" className="bg-surface-muted">
      <div className="section-shell py-14 sm:py-20 lg:py-24">
        <div className="mb-8 grid gap-4 border-b border-slate-300 pb-7 sm:mb-12 sm:pb-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="section-kicker">More services</p>
            <h2 id="services-heading" className="section-heading mt-4 max-w-2xl">
              Rentals, repairs and <span className="block text-brand-700">student deals.</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-7 text-slate-600 sm:text-base">Need equipment temporarily, a repair, or a student offer? Start here.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {SERVICES.map((service) => {
            const media = service.placement ? mediaByPlacement[service.placement] : [];
            return (
              <Link key={service.href} href={service.href} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                {media.length > 0 ? (
                  <div className="grid aspect-[16/7] grid-cols-2 gap-1 overflow-hidden bg-slate-100">
                    {media.slice(0, 2).map((item, index) => (
                      <div key={item.id} className={"relative min-w-0 overflow-hidden " + (index === 0 && media.length === 1 ? "col-span-2" : "")}>
                        <Image src={getPublicStorageUrl("site-media", item.storage_path)} alt={item.alt_text} fill sizes="(max-width: 1023px) 100vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex aspect-[16/7] items-center justify-center bg-gradient-to-br from-navy-950 to-brand-800 text-white">
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 bg-white/10">{service.icon}</span>
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-400">{service.number}</span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-800 transition-colors group-hover:bg-brand-700 group-hover:text-white">{service.icon}</span>
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-navy-950">{service.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{service.description}</p>
                  <span className="cc-text-link mt-5 inline-flex w-fit items-center gap-2 text-sm">{service.action} <span aria-hidden="true">↗</span></span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
