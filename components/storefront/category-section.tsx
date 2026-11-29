import Image from "next/image";
import Link from "next/link";
import type { CategorySummary, ProductListItem } from "@/types/catalog";
import { formatCategoryName } from "@/lib/format/category";
import { getPublicStorageUrl } from "@/lib/storage";

export function CategorySection({
  categories: allCategories,
  featuredProducts,
}: {
  categories: CategorySummary[];
  featuredProducts: ProductListItem[];
}) {
  const categories = allCategories.filter(
    (category) => category.parent_id === null && category.name.trim() !== "" && category.slug.trim() !== "",
  );
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="shop-by-category-heading" className="overflow-hidden bg-white">
      <div className="section-shell py-14 sm:py-[4.5rem] lg:py-24">
        <div className="grid gap-8 border-b border-slate-200 pb-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-end lg:gap-16 lg:pb-10">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Explore the catalogue</p>
            <h2 id="shop-by-category-heading" className="mt-4 max-w-lg text-[clamp(2.25rem,4vw,3.65rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
              Start with what you need.
            </h2>
          </div>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-md text-sm leading-7 text-slate-600 sm:text-base">
              Browse by equipment type, then compare specifications, prices and availability across the catalogue.
            </p>
            <Link href="/shop" className="inline-flex min-h-10 shrink-0 items-center gap-2 text-sm font-bold text-brand-800 transition-colors hover:text-navy-950">
              All products <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
          {categories.map((category, index) => {
            const name = formatCategoryName(category.name);
            const matchingProduct = featuredProducts.find((product) => product.category?.id === category.id && product.primary_image);
            const imageUrl = matchingProduct?.primary_image
              ? getPublicStorageUrl("product-images", matchingProduct.primary_image.storage_path)
              : null;

            return (
              <Link
                key={category.id}
                href={`/shop/${category.slug}`}
                aria-label={`Browse ${name}`}
                className="group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-[#f4f7fb] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-[0_22px_45px_-30px_rgba(9,20,38,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 sm:min-h-[245px] sm:p-6"
              >
                <span aria-hidden="true" className="absolute -right-8 -top-8 h-36 w-36 rounded-full border border-brand-100 transition-transform duration-500 group-hover:scale-125" />
                <span className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-brand-800">{String(index + 1).padStart(2, "0")}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-sm text-navy-800 transition-all group-hover:border-brand-700 group-hover:bg-brand-700 group-hover:text-white">↗</span>
                </span>
                <span className="relative z-10 mt-8 flex items-end justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-xl font-bold tracking-[-0.035em] text-navy-950 sm:text-2xl">{name}</span>
                    <span className="mt-2 block text-xs font-semibold text-slate-500 transition-colors group-hover:text-brand-800">Explore category</span>
                  </span>
                  <span aria-hidden="true" className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-white/75 sm:h-28 sm:w-28">
                    {imageUrl ? (
                      <Image src={imageUrl} alt="" fill sizes="112px" className="object-contain p-2 transition-transform duration-500 group-hover:scale-110" />
                    ) : (
                      <CategoryIllustration name={name} />
                    )}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CategoryIllustration({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (/phone|mobile|tablet/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className="relative z-10 h-14 w-14 text-brand-800" fill="none"><rect x="20" y="6" width="24" height="52" rx="4" stroke="currentColor" strokeWidth="2.5" /><path d="M27 12h10M29 50h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
  }
  if (/printer|scanner/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className="relative z-10 h-14 w-14 text-brand-800" fill="none"><path d="M18 23V9h28v14M16 45H9V25h46v20h-7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /><path d="M18 38h28v17H18zM23 14h18M23 44h18M23 49h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
  }
  if (/network|router|wifi/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className="relative z-10 h-14 w-14 text-brand-800" fill="none"><rect x="9" y="30" width="46" height="21" rx="5" stroke="currentColor" strokeWidth="2.5" /><path d="M19 30a13 13 0 0 1 26 0M25 30a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
  }
  return <svg viewBox="0 0 64 64" className="relative z-10 h-14 w-14 text-brand-800" fill="none"><rect x="7" y="8" width="50" height="36" rx="3" stroke="currentColor" strokeWidth="2.5" /><path d="M3 54h58l-6-10H9L3 54ZM27 44v10M37 44v10" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
}
