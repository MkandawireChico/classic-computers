import Image from "next/image";
import Link from "next/link";
import { getPublicStorageUrl } from "@/lib/storage";
import { getServiceCardMedia } from "@/lib/data/site-media";

const SERVICES = [
  {
    placement: "rental_promo" as const,
    href: "/rentals",
    title: "Laptop Rentals",
    description: "Short- and long-term laptop rentals with pre-configured devices, flexible periods, and technical support.",
    fallback: "Laptop rental imagery",
  },
  {
    placement: "repair_promo" as const,
    href: "/repairs",
    title: "Repairs & Maintenance",
    description: "Diagnostics, screen replacements, and hardware/software repairs by technicians, plus service ticket tracking.",
    fallback: "Laptop repair imagery",
  },
  {
    placement: "student_promo" as const,
    href: "/student-deals",
    title: "Student Deals",
    description: "Student-friendly laptops and tech essentials with verification details and current offers.",
    fallback: "Student offers imagery",
  },
];

export async function ServicesSection() {
  const media = await Promise.all(SERVICES.map((service) => getServiceCardMedia(service.placement)));

  return (
    <section aria-labelledby="services-heading" className="overflow-hidden bg-[#f5f8fc]">
      <div className="section-shell py-10 sm:py-12 lg:py-16">
        <div className="mb-8 border-b border-slate-200 pb-7 sm:mb-10 sm:pb-8">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Support beyond the sale</p>
          <h2 id="services-heading" className="mt-3 max-w-2xl text-[clamp(2.3rem,4vw,3.7rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
            Rentals, repairs and student offers
          </h2>
        </div>

        <div className="grid gap-9 sm:gap-10 lg:grid-cols-3 lg:gap-7">
          {SERVICES.map((service, index) => {
            const item = media[index];

            return (
              <article key={service.href} className="flex min-w-0 flex-col gap-3 sm:gap-4">
                <div className="min-h-[76px] lg:min-h-[184px]">
                  <h3 className="text-lg font-bold tracking-tight text-navy-950 sm:text-xl lg:text-2xl">{service.title}</h3>
                  <p className="mt-2 max-w-md text-sm leading-6 text-slate-600 lg:text-base lg:leading-7">{service.description}</p>
                  <Link href={service.href} className="mt-3 inline-flex min-h-9 items-center text-sm font-semibold text-brand-800 underline decoration-brand-300 underline-offset-4 hover:text-brand-900 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 lg:text-base">Explore {service.title}</Link>
                </div>

                <Link
                  href={service.href}
                  aria-label={`Explore ${service.title}`}
                  className="group relative block aspect-[16/9] overflow-hidden rounded-2xl lg:aspect-[4/3] border border-slate-200 bg-gradient-to-br from-sky-100 via-blue-50 to-slate-100 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_24px_50px_-34px_rgba(9,20,38,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                >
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
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
