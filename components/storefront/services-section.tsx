import Image from "next/image";
import Link from "next/link";
import { getPublicStorageUrl } from "@/lib/storage";
import { getServiceCardMedia } from "@/lib/data/site-media";

const SERVICES = [
  { placement: "rental_promo" as const, href: "/rentals", fallback: "Laptop rental imagery" },
  { placement: "repair_promo" as const, href: "/repairs", fallback: "Laptop repair imagery" },
  { placement: "student_promo" as const, href: "/student-deals", fallback: "Student offers imagery" },
];

export async function ServicesSection() {
  const media = await Promise.all(SERVICES.map((service) => getServiceCardMedia(service.placement)));
  return (
    <section aria-labelledby="services-heading" className="overflow-hidden bg-[#f5f8fc]">
      <div className="section-shell py-10 sm:py-12 lg:py-16">
        <div className="mb-6 grid gap-4 border-b border-slate-200 pb-8 sm:mb-8 sm:pb-7 lg:grid-cols-[1fr_0.7fr] lg:items-end">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Support beyond the sale</p>
            <h2 id="services-heading" className="mt-3 max-w-2xl text-[clamp(2.3rem,4vw,3.7rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">Rentals, repairs and student offers</h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-slate-600 sm:text-base">Get practical support for your equipment, explore rental options and view current student offers.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
          {SERVICES.map((service, index) => {
            const item = media[index];
            return (
              <Link key={service.href} href={service.href} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_24px_50px_-34px_rgba(9,20,38,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-sky-100 via-blue-50 to-slate-100">
                  {item ? (
                    <Image
                      src={getPublicStorageUrl("site-media", item.storage_path)}
                      alt={item.alt_text || service.fallback}
                      fill
                      sizes="(max-width: 1023px) 100vw, 33vw"
                      className="object-contain"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm font-medium text-slate-500">
                      {service.fallback}. Upload an image in Admin → Site Media.
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
