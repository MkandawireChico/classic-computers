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
    <section aria-labelledby="hero-heading" className="relative isolate flex min-h-[520px] items-center overflow-hidden bg-navy-950 text-white sm:min-h-[580px] lg:min-h-[600px] 2xl:min-h-[640px]">
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          fill
          priority
          sizes="100vw"
          className="cc-media-drift absolute inset-0 -z-20 h-full w-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_78%_22%,rgba(22,139,206,0.38),transparent_34%),linear-gradient(120deg,#091426_0%,#142b49_58%,#0b5b91_100%)]" />
      )}
      <div aria-hidden="true" className="cc-media-overlay absolute inset-0 -z-10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 rounded-full border border-white/10 sm:-right-12">
        <span className="absolute inset-8 rounded-full border border-white/10" />
        <span className="absolute inset-16 rounded-full border border-white/10" />
      </div>

      <div className="section-shell relative z-10 py-16 sm:py-20 lg:py-20 2xl:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.72fr)] lg:gap-16 2xl:gap-20">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-100 shadow-sm backdrop-blur sm:text-xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.8)]" />
            Technology and ICT solutions · Blantyre
          </p>
          <h1 id="hero-heading" className="mt-7 max-w-3xl text-balance text-[clamp(2.7rem,5.2vw,4.75rem)] font-extrabold leading-[1.01] tracking-[-0.06em] text-white">
            Technology for <span className="text-cyan-200">work, study</span> and business.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-100 sm:text-lg sm:leading-8">
            Find laptops, computers and ICT equipment. Get help with equipment rentals, repairs and technology supply for your organisation.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/shop" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-brand-500 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-950/25 transition-colors hover:bg-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950">
              Explore the catalogue <span aria-hidden="true" className="text-lg">↗</span>
            </Link>
            <Link href="/corporate/enquire" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/35 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:border-white/60 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-950">
              Request a business quote
            </Link>
          </div>
          <div className="mt-10 grid max-w-xl grid-cols-3 gap-3 border-t border-white/20 pt-5 lg:mt-9">
            <Link href="/shop" className="group min-w-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <span className="block text-sm font-bold text-white transition-colors group-hover:text-cyan-200">Shop</span>
              <span className="mt-1 block text-xs leading-5 text-slate-300">Browse equipment</span>
            </Link>
            <Link href="/rentals" className="group min-w-0 border-l border-white/20 pl-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <span className="block text-sm font-bold text-white transition-colors group-hover:text-cyan-200">Rent</span>
              <span className="mt-1 block text-xs leading-5 text-slate-300">Short-term equipment</span>
            </Link>
            <Link href="/repairs" className="group min-w-0 border-l border-white/20 pl-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <span className="block text-sm font-bold text-white transition-colors group-hover:text-cyan-200">Repair</span>
              <span className="mt-1 block text-xs leading-5 text-slate-300">Technical support</span>
            </Link>
          </div>
        </div>
        <aside aria-label="Classic Computers services" className="hidden lg:block">
          <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-navy-950/55 p-7 shadow-2xl shadow-navy-950/30 backdrop-blur-md xl:p-8">
            <div aria-hidden="true" className="absolute -right-16 -top-20 h-56 w-56 rounded-full border border-cyan-200/15" />
            <div aria-hidden="true" className="absolute -right-8 -top-12 h-40 w-40 rounded-full border border-cyan-200/15" />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-200">Classic Computers</p>
            <h2 className="mt-4 max-w-xs text-2xl font-bold leading-tight tracking-tight text-white xl:text-3xl">Technology support from purchase to after-sales.</h2>
            <div className="mt-7 divide-y divide-white/15 border-y border-white/15">
              <Link href="/shop" className="group flex items-center justify-between gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
                <span><span className="block text-sm font-bold text-white group-hover:text-cyan-200">Shop equipment</span><span className="mt-1 block text-xs text-slate-300">Browse computers and accessories</span></span>
                <span aria-hidden="true" className="text-lg text-cyan-200 transition-transform group-hover:translate-x-1">↗</span>
              </Link>
              <Link href="/rentals" className="group flex items-center justify-between gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
                <span><span className="block text-sm font-bold text-white group-hover:text-cyan-200">Rent equipment</span><span className="mt-1 block text-xs text-slate-300">Ask about rental availability</span></span>
                <span aria-hidden="true" className="text-lg text-cyan-200 transition-transform group-hover:translate-x-1">↗</span>
              </Link>
              <Link href="/repairs" className="group flex items-center justify-between gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
                <span><span className="block text-sm font-bold text-white group-hover:text-cyan-200">Get technical support</span><span className="mt-1 block text-xs text-slate-300">Repairs and after-sales assistance</span></span>
                <span aria-hidden="true" className="text-lg text-cyan-200 transition-transform group-hover:translate-x-1">↗</span>
              </Link>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-300">Based in Blantyre, serving individuals and organisations.</p>
          </div>
        </aside>
        </div>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-navy-950/35 to-transparent" />
    </section>
  );
}
