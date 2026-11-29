import Image from "next/image";
import Link from "next/link";
import type { ProductListItem } from "@/types/catalog";
import { getSiteMedia } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

export async function Hero({ fallbackProduct }: { fallbackProduct?: ProductListItem }) {
  const media = await getSiteMedia("homepage_hero", 1);
  const heroMedia = media[0] ?? null;
  const imageUrl = heroMedia
    ? getPublicStorageUrl("site-media", heroMedia.storage_path)
    : fallbackProduct?.primary_image
      ? getPublicStorageUrl("product-images", fallbackProduct.primary_image.storage_path)
      : null;
  const imageAlt = heroMedia?.alt_text?.trim() || (fallbackProduct ? fallbackProduct.name : "Technology products from Classic Computers");

  return (
    <section aria-labelledby="hero-heading" className="overflow-hidden bg-[#f5f8fc]">
      <div className="section-shell grid items-center gap-7 py-7 sm:gap-9 sm:py-10 lg:grid-cols-[1fr_0.92fr] lg:gap-12 lg:py-12">
        <div className="max-w-2xl">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-800 sm:text-xs">
            Blantyre, Malawi <span className="px-1.5 text-slate-300">/</span> Computers & ICT equipment
          </p>
          <h1 id="hero-heading" className="mt-4 max-w-[12ch] text-balance text-[clamp(2.8rem,5.2vw,4.8rem)] font-bold leading-[0.98] tracking-[-0.07em] text-navy-950">
            Technology for work, study and business.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-7 text-slate-600 sm:text-base">
            Shop computers and ICT equipment, with practical help from a local team before and after your purchase.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/shop" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-navy-950 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
              Shop products <span aria-hidden="true">↗</span>
            </Link>
            <Link href="/contact" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-navy-900 transition-colors hover:border-brand-300 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
              Contact our team
            </Link>
          </div>
        </div>

        <div className="relative min-w-0">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-navy-950 sm:rounded-3xl">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={imageAlt}
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 48vw"
                className="object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col justify-end bg-[linear-gradient(135deg,#10243a,#164b70)] p-6 sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Classic Computers</p>
                <p className="mt-2 max-w-sm text-2xl font-bold leading-tight text-white sm:text-3xl">Computers, equipment and support.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
