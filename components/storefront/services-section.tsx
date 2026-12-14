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
    description: "Contact us to discuss available laptops, rental periods and pricing.",
    action: "Enquire About Rentals",
    icon: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.6" /><path d="M2 21h20l-2-4H4l-2 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
  },
  {
    number: "02",
    placement: "repair" as const,
    href: "/repairs",
    title: "Repairs & support",
    description: "Request a repair and track the progress of your service ticket.",
    action: "Request a Repair",
    icon: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  },
  {
    number: "03",
    placement: null,
    href: "/student-deals",
    title: "Student deals",
    description: "Visit the student deals page for verification information and current offers.",
    action: "View Student Offers",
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
    <section aria-labelledby="services-heading" className="overflow-hidden bg-[#f5f8fc]">
      <div className="section-shell py-10 sm:py-12 lg:py-16">
        <div className="mb-6 grid gap-4 border-b border-slate-200 pb-8 sm:mb-8 sm:pb-7 lg:grid-cols-[1fr_0.7fr] lg:items-end">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Support beyond the sale</p>
            <h2 id="services-heading" className="mt-3 max-w-2xl text-[clamp(2.3rem,4vw,3.7rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
              Rentals, repairs and student offers
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-slate-600 sm:text-base">
            Get practical support for your equipment, explore rental options and view current student offers.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
          {SERVICES.map((service) => {
            const media = service.placement ? mediaByPlacement[service.placement] : [];
            const firstMedia = media[0];
            return (
              <Link key={service.href} href={service.href} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_24px_50px_-34px_rgba(9,20,38,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                <div className="relative aspect-[16/9] overflow-hidden bg-[#eaf4fb]">
                  {firstMedia ? (
                    <Image src={getPublicStorageUrl("site-media", firstMedia.storage_path)} alt={firstMedia.alt_text} fill sizes="(max-width: 1023px) 100vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.045]" />
                  ) : (
                    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_70%_20%,rgba(59,181,242,0.24),transparent_42%),linear-gradient(145deg,#f7fbff,#e4f1fa)] text-brand-800">
                      <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-200 bg-white/80">{service.icon}</span>
                    </div>
                  )}
                  <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-navy-950/55 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-white backdrop-blur">{service.number}</span>
                </div>
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-xl font-bold tracking-[-0.035em] text-navy-950">{service.title}</h3>
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-sm text-brand-800 transition-all group-hover:border-brand-700 group-hover:bg-brand-700 group-hover:text-white">↗</span>
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">{service.description}</p>
                  <span className="mt-6 inline-flex w-fit items-center gap-2 border-b border-brand-300 pb-1 text-sm font-bold text-brand-800 transition-colors group-hover:border-brand-800 group-hover:text-navy-950">{service.action}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
