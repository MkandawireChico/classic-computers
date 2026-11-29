import Image from "next/image";
import Link from "next/link";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

export async function Hero() {
  const [heroImage, banner, storePhoto] = await Promise.all([
    getSiteMedia("homepage_hero", 1),
    getSiteMedia("homepage_banner", 1),
    getSiteMedia("store_photo", 1),
  ]);
  const media = heroImage[0] ?? banner[0] ?? storePhoto[0] ?? null;
  const imageUrl = media ? getPublicStorageUrl("site-media", media.storage_path) : null;

  return (
    <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden bg-[#f5f8fc]">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-0 -z-10 h-[34rem] w-[34rem] rounded-full bg-brand-100/60 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 bottom-0 -z-10 h-[30rem] w-[30rem] rounded-full bg-cyan-100/50 blur-3xl" />

      <div className="section-shell grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-[5.5rem] 2xl:gap-20 2xl:py-24">
        <div className="relative z-10 max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800 sm:text-xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-600 ring-4 ring-brand-100" />
            Classic Computers <span className="text-slate-300">/</span> Blantyre, Malawi
          </p>

          <h1 id="hero-heading" className="mt-7 max-w-[13ch] text-balance text-[clamp(3.1rem,5.7vw,5.35rem)] font-bold leading-[0.96] tracking-[-0.075em] text-navy-950">
            Good technology. <span className="text-brand-700">Real support.</span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg sm:leading-8">
            Find computers and ICT equipment for work, study and business. Get help with rentals, repairs and the technology decisions that come after the sale.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/shop"
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-navy-950 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-navy-950/15 transition-all hover:-translate-y-0.5 hover:bg-brand-800 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              Explore the catalogue <span aria-hidden="true" className="text-lg">↗</span>
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/80 px-7 py-3.5 text-sm font-bold text-navy-900 transition-colors hover:border-brand-300 hover:bg-white hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              Talk to our team
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200 pt-6 text-sm font-semibold text-slate-600">
            <Link href="/rentals" className="inline-flex items-center gap-2 transition-colors hover:text-brand-800">
              Equipment rentals <span aria-hidden="true" className="text-brand-700">↗</span>
            </Link>
            <span aria-hidden="true" className="hidden h-1 w-1 rounded-full bg-slate-300 sm:block" />
            <Link href="/repairs" className="inline-flex items-center gap-2 transition-colors hover:text-brand-800">
              Repairs & support <span aria-hidden="true" className="text-brand-700">↗</span>
            </Link>
            <span aria-hidden="true" className="hidden h-1 w-1 rounded-full bg-slate-300 sm:block" />
            <Link href="/corporate" className="inline-flex items-center gap-2 transition-colors hover:text-brand-800">
              Business supply <span aria-hidden="true" className="text-brand-700">↗</span>
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[620px] lg:max-w-none">
          <div aria-hidden="true" className="absolute -right-4 -top-4 z-0 h-28 w-28 rounded-2xl border border-brand-200 sm:-right-5 sm:-top-5 sm:h-36 sm:w-36" />
          <div className="relative z-10 aspect-[5/4] overflow-hidden rounded-[1.6rem] bg-navy-950 shadow-[0_32px_80px_-38px_rgba(9,20,38,0.55)] sm:rounded-[2rem] lg:aspect-[4/4.7]">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt=""
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 48vw"
                className="object-cover"
              />
            ) : (
              <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_72%_25%,rgba(59,181,242,0.5),transparent_32%),linear-gradient(145deg,#091426_0%,#123f61_58%,#168bce_100%)]">
                <div className="absolute -right-12 top-12 h-64 w-64 rounded-full border border-white/15 sm:h-80 sm:w-80" />
                <div className="absolute -right-2 top-24 h-48 w-48 rounded-full border border-white/15 sm:h-64 sm:w-64" />
                <div className="absolute bottom-16 left-8 right-8 flex items-end justify-center gap-3 sm:bottom-20">
                  <div className="h-36 w-[48%] rounded-t-xl border border-white/20 bg-white/10 shadow-2xl backdrop-blur-sm sm:h-52">
                    <div className="m-3 h-[72%] rounded-md border border-white/20 bg-gradient-to-br from-cyan-100/30 to-white/5" />
                  </div>
                  <div className="h-24 w-[30%] rounded-t-xl border border-white/20 bg-white/10 shadow-2xl backdrop-blur-sm sm:h-36">
                    <div className="m-2 h-[72%] rounded-md border border-white/20 bg-gradient-to-br from-cyan-100/30 to-white/5" />
                  </div>
                </div>
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/10 to-transparent" />
            <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-navy-950/35 px-3.5 py-2 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white backdrop-blur-md sm:left-7 sm:top-7 sm:text-[10px]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
              Technology, made practical
            </div>
            <div className="absolute bottom-0 left-0 right-0 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7 lg:p-8">
              <div className="max-w-sm">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200">More than a product</p>
                <p className="mt-2 text-xl font-bold leading-tight tracking-[-0.035em] text-white sm:text-2xl">
                  From choosing your equipment to getting support.
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90 backdrop-blur sm:inline-flex">
                Blantyre · Malawi
              </span>
            </div>
          </div>
          <div aria-hidden="true" className="absolute -bottom-5 -left-5 z-0 h-24 w-24 rounded-full border border-cyan-200 sm:-bottom-7 sm:-left-7 sm:h-32 sm:w-32" />
        </div>
      </div>
    </section>
  );
}
