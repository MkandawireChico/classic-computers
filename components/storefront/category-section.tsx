import Link from "next/link";
import type { CategorySummary } from "@/types/catalog";
import { formatCategoryName } from "@/lib/format/category";

const featuredCategoryMatchers = [
  /laptop|notebook/i,
  /desktop|workstation|all-in-one|\\bpc\\b/i,
  /phone|mobile|tablet/i,
  /accessor|peripheral/i,
];

function selectFeaturedCategories(categories: CategorySummary[]) {
  const selected = featuredCategoryMatchers
    .map((matcher) => categories.find((category) => matcher.test(`${category.name} ${category.slug}`)))
    .filter((category): category is CategorySummary => Boolean(category));

  for (const category of categories) {
    if (selected.length >= 4) break;
    if (!selected.some((item) => item.id === category.id)) selected.push(category);
  }

  return selected.slice(0, 4);
}

export function CategorySection({ categories: allCategories }: { categories: CategorySummary[] }) {
  const categories = allCategories.filter(
    (category) => category.parent_id === null && category.name.trim() !== "" && category.slug.trim() !== "",
  );
  const featuredCategories = selectFeaturedCategories(categories);

  if (featuredCategories.length === 0) return null;

  return (
    <section aria-labelledby="shop-by-category-heading" className="overflow-hidden bg-white">
      <div className="section-shell py-10 sm:py-12 lg:py-16">
        <div className="grid gap-4 border-b border-slate-200 pb-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-10 lg:pb-6">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Explore the catalogue</p>
            <h2 id="shop-by-category-heading" className="mt-2 max-w-lg text-[clamp(1.9rem,3.2vw,2.8rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
              Start with what you need.
            </h2>
          </div>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-md text-sm leading-6 text-slate-600">
              Browse by equipment type, then compare specifications, prices and availability across the catalogue.
            </p>
            <Link href="/shop" className="inline-flex min-h-10 shrink-0 items-center gap-2 text-sm font-bold text-brand-800 transition-colors hover:text-navy-950">
              All products <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {featuredCategories.map((category, index) => {
            const name = formatCategoryName(category.name);

            return (
              <Link
                key={category.id}
                href={`/shop/${category.slug}`}
                aria-label={`Browse ${name}`}
                className="group relative flex min-h-[172px] flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-[#f4f7fb] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-brand-300 hover:shadow-[0_22px_45px_-30px_rgba(9,20,38,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 sm:min-h-[184px] sm:p-5"
              >
                <span aria-hidden="true" className="absolute -right-8 -top-8 h-28 w-28 rounded-full border border-brand-100 transition-transform duration-500 group-hover:scale-125" />
                <span className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-brand-800">{String(index + 1).padStart(2, "0")}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-sm text-navy-800 transition-all group-hover:border-brand-700 group-hover:bg-brand-700 group-hover:text-white">↗</span>
                </span>
                <span className="relative z-10 mt-5 flex items-end justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-base font-bold tracking-[-0.035em] text-navy-950 sm:text-lg">{name}</span>
                    <span className="mt-1 block text-[10px] font-semibold text-slate-500 transition-colors group-hover:text-brand-800">Explore category</span>
                  </span>
                  <span aria-hidden="true" className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-xl border border-white/80 bg-white/75">
                    <CategoryIllustration name={name} />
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
  const common = "h-10 w-10 text-brand-800";

  if (/phone|mobile|tablet/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className={common} fill="none"><rect x="20" y="6" width="24" height="52" rx="4" stroke="currentColor" strokeWidth="2.5" /><path d="M27 12h10M29 50h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
  }
  if (/accessor|peripheral/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className={common} fill="none"><rect x="7" y="10" width="34" height="25" rx="3" stroke="currentColor" strokeWidth="2.5" /><path d="M12 17h24M12 23h24M12 29h17M45 31c0-5 4-9 9-9s7 4 7 9v12c0 6-4 10-8 10s-8-4-8-10V31Z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }
  if (/printer|scanner/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className={common} fill="none"><path d="M18 23V9h28v14M16 45H9V25h46v20h-7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /><path d="M18 38h28v17H18zM23 14h18M23 44h18M23 49h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
  }
  if (/network|router|wifi/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className={common} fill="none"><rect x="9" y="30" width="46" height="21" rx="5" stroke="currentColor" strokeWidth="2.5" /><path d="M19 30a13 13 0 0 1 26 0M25 30a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
  }
  if (/laptop|notebook/i.test(lower)) {
    return <svg viewBox="0 0 64 64" className={common} fill="none"><rect x="12" y="9" width="40" height="31" rx="3" stroke="currentColor" strokeWidth="2.5" /><path d="M5 49h54l-5-9H10l-5 9Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
  }
  return <svg viewBox="0 0 64 64" className={common} fill="none"><rect x="7" y="7" width="50" height="36" rx="3" stroke="currentColor" strokeWidth="2.5" /><path d="M3 54h58l-6-11H9L3 54ZM27 43v11M37 43v11" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /></svg>;
}
