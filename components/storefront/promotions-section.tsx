import Image from "next/image";
import Link from "next/link";
import { getActivePromotions } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

export async function PromotionsSection() {
  const promotions = await getActivePromotions();
  if (promotions.length === 0) return null;

  return (
    <section aria-labelledby="promotions-heading" className="border-y border-slate-200 bg-white">
      <div className="section-shell py-12 sm:py-16 lg:py-[4.5rem]">
        <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker">Offers and updates</p>
            <h2 id="promotions-heading" className="section-heading mt-3">Promotions at Classic Computers.</h2>
            <p className="section-description mt-3">See current offers and important service announcements from our team.</p>
          </div>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{promotions.length} current {promotions.length === 1 ? "promotion" : "promotions"}</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
          {promotions.map((promotion) => {
            const mediaUrl = getPublicStorageUrl("site-media", promotion.media.storage_path);
            const external = Boolean(promotion.cta_url?.startsWith("http://") || promotion.cta_url?.startsWith("https://"));
            return (
              <article key={promotion.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
                <div className="relative aspect-[16/9] overflow-hidden bg-slate-100">
                  {promotion.media.media_type === "video" ? (
                    <video
                      src={mediaUrl}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      aria-label={promotion.media.alt_text || promotion.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Image
                      src={mediaUrl}
                      alt={promotion.media.alt_text}
                      fill
                      sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                    />
                  )}
                </div>
                <div className="flex min-h-[170px] flex-col p-5">
                  <h3 className="text-xl font-bold text-navy-950">{promotion.title}</h3>
                  {promotion.description ? <p className="mt-2 text-sm leading-6 text-slate-600">{promotion.description}</p> : null}
                  {promotion.cta_label && promotion.cta_url ? (
                    external ? (
                      <a href={promotion.cta_url} target="_blank" rel="noopener noreferrer" className="cc-text-link mt-auto inline-flex w-fit items-center gap-2 pt-5 text-sm">{promotion.cta_label} <span aria-hidden="true">↗</span></a>
                    ) : (
                      <Link href={promotion.cta_url} className="cc-text-link mt-auto inline-flex w-fit items-center gap-2 pt-5 text-sm">{promotion.cta_label} <span aria-hidden="true">↗</span></Link>
                    )
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
