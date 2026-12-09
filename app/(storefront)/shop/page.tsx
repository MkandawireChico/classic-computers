import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { searchShop } from "@/lib/data/products";
import { getBrands } from "@/lib/data/brands";
import { getCategories } from "@/lib/data/categories";
import { ShopProductResults } from "@/components/storefront/shop-product-results";
import { ShopFilters } from "@/components/storefront/shop-filters";
import { ShopSearch } from "@/components/storefront/shop-search";
import { SortSelect } from "@/components/storefront/sort-select";
import { parseShopSearchParams } from "@/lib/shop-params";
import { formatCategoryName } from "@/lib/format/category";
import { getCompareIdsReadOnly } from "@/lib/services/compare";

export const metadata: Metadata = {
  title: "Shop",
  description: "Browse computers and ICT equipment from Classic Computers in Malawi.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  if (searchParams.page !== undefined) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page") continue;
      if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
      else if (typeof value === "string") params.set(key, value);
    }
    const query = params.toString();
    redirect(query ? `/shop?${query}` : "/shop");
  }

  const filters = parseShopSearchParams(searchParams);
  const [result, brands, categories] = await Promise.all([
    searchShop({ ...filters, page: 1, pageSize: 24 }),
    getBrands(),
    getCategories(),
  ]);
  const hasActiveFilters = Boolean(
    filters.query || filters.brandSlugs?.length || filters.minPrice !== undefined || filters.maxPrice !== undefined || filters.availableOnly,
  );
  const topCategories = categories.filter((category) => category.parent_id === null && category.name.trim() && category.slug.trim());
  const compareCount = getCompareIdsReadOnly().length;
  const categoryShortcuts = topCategories.slice(0, 6);

  return (
    <main className="min-h-screen bg-[#f6f8fb]">
      <div className="section-shell pb-12 pt-4 sm:pb-14 sm:pt-6 lg:pb-16">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs font-medium text-slate-500">
          <Link href="/" className="rounded-sm hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Home</Link>
          <span aria-hidden="true" className="mx-2 text-slate-300">/</span>
          <span aria-current="page" className="text-navy-900">Shop</span>
        </nav>

        <header className="border-b border-slate-200 pb-5 sm:pb-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">Classic Computers · Catalogue</p>
              <h1 className="mt-1.5 text-2xl font-bold leading-tight tracking-[-0.05em] text-navy-950 sm:text-3xl">What are you looking for?</h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">Search products, browse categories and compare equipment in one place.</p>
            </div>
            <Link href="/contact" className="hidden shrink-0 text-xs font-bold text-brand-800 hover:text-navy-950 sm:inline-flex sm:items-center sm:gap-1">
              Need help choosing? <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_8px_24px_-20px_rgba(9,20,38,0.35)] sm:p-3">
            <ShopSearch initialQuery={filters.query ?? ""} />
          </div>
          <p className="mt-2 px-1 text-[11px] text-slate-500">Search by product name, brand or SKU.</p>

          {categoryShortcuts.length > 0 ? (
            <nav aria-label="Quick product categories" className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
              <Link href="/shop" aria-current={!hasActiveFilters ? "page" : undefined} className={`inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${!hasActiveFilters ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-navy-800 hover:border-brand-300 hover:text-brand-800"}`}>All products</Link>
              {categoryShortcuts.map((category) => (
                <Link key={category.id} href={`/shop/${category.slug}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-navy-800 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                  {formatCategoryName(category.name)}
                </Link>
              ))}
            </nav>
          ) : null}
        </header>

        {topCategories.length > 0 ? (
          <section aria-labelledby="shop-category-heading" className="border-b border-slate-200 py-5 sm:py-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Explore the catalogue</p>
                <h2 id="shop-category-heading" className="mt-1 text-lg font-bold tracking-tight text-navy-950">Browse by category</h2>
              </div>
              <Link href="/shop" className="text-xs font-bold text-brand-800 hover:text-navy-950">View all <span aria-hidden="true">→</span></Link>
            </div>
            <nav aria-label="Browse product categories" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {topCategories.map((category, index) => (
                <Link
                  key={category.id}
                  href={`/shop/${category.slug}`}
                  className={`group flex min-h-[58px] items-center gap-3 px-3.5 py-3 transition-colors hover:bg-brand-50/60 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-5 ${index > 0 ? "border-t border-slate-100" : ""}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-brand-800 transition-colors group-hover:bg-brand-100">
                    <CategoryIcon name={category.name} />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold text-navy-900 group-hover:text-brand-800">{formatCategoryName(category.name)}</span>
                  <span aria-hidden="true" className="text-xl leading-none text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700">›</span>
                </Link>
              ))}
            </nav>
          </section>
        ) : null}

        <section aria-label="Product catalogue" className="pt-5 sm:pt-6">
          <div className="mb-4 flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-800">Find your next device</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-navy-950">Popular products</h2>
              <p className="mt-1 text-xs text-slate-500" aria-live="polite" aria-atomic="true">
                {result.total === 0 ? "No matching products" : `${result.total} product${result.total === 1 ? "" : "s"} in the catalogue`}
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              <details className="group relative">
                <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-navy-800 hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                  <FilterIcon /> Filters <span aria-hidden="true" className="text-slate-400">⌄</span>
                </summary>
                <div className="absolute right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                  <ShopFilters brands={brands} categories={categories} />
                </div>
              </details>
              {compareCount > 0 ? (
                <Link href="/compare" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 px-3.5 text-xs font-bold text-brand-800 hover:bg-brand-100">Compare ({compareCount})</Link>
              ) : null}
              <SortSelect />
            </div>
          </div>

          {result.items.length > 0 ? (
            <ShopProductResults initialProducts={result.items} total={result.total} filters={filters} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center sm:px-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="13" rx="2" />
                  <path d="M8 21h8M12 17v4" strokeLinecap="round" />
                  <path d="m9 9 6 4m0-4-6 4" strokeLinecap="round" />
                </svg>
              </div>
              <h2 className="mt-5 text-lg font-bold text-navy-950">{hasActiveFilters ? "No products match those filters" : "No products are listed right now"}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {hasActiveFilters ? "Try a different search, remove a filter or return to the full catalogue." : "Please check back soon or contact our team for help finding a product."}
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                {hasActiveFilters ? <Link href="/shop" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-950 px-5 text-sm font-semibold text-white hover:bg-navy-800">Clear search and filters</Link> : null}
                <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-950 hover:bg-slate-50">Contact the team</Link>
              </div>
            </div>
          )}
        </section>

        <div className="mt-8 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-sm font-bold text-navy-950">Buying for a business, school or organisation?</p>
            <p className="mt-0.5 text-xs text-slate-500">Request a tailored quotation for equipment and larger quantities.</p>
          </div>
          <Link href="/corporate" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-navy-950 px-4 text-xs font-bold text-white hover:bg-brand-800">Explore corporate supply <span aria-hidden="true" className="ml-2">→</span></Link>
        </div>
      </div>
    </main>
  );
}

function CategoryIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  const common = "h-5 w-5";
  if (/laptop|notebook/i.test(lower)) return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="5" y="4" width="14" height="12" rx="1.5"/><path d="M2.5 19h19l-2-3H4.5l-2 3Z" strokeLinejoin="round"/></svg>;
  if (/printer|scanner/i.test(lower)) return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 8V3h10v5M6 17H3V9h18v8h-3M7 14h10v7H7z"/></svg>;
  if (/network|router|wifi/i.test(lower)) return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 9a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0M9 15a4 4 0 0 1 6 0M12 19h.01" strokeLinecap="round"/></svg>;
  if (/accessor|peripheral|headphone/i.test(lower)) return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 13v-2a8 8 0 0 1 16 0v2M4 13h4v7H6a2 2 0 0 1-2-2v-5ZM20 13h-4v7h2a2 2 0 0 0 2-2v-5Z" strokeLinejoin="round"/></svg>;
  if (/phone|mobile|tablet/i.test(lower)) return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 5h4M11 19h2" strokeLinecap="round"/></svg>;
  return <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="13" rx="1.5"/><path d="M8 21h8M12 16v5" strokeLinecap="round"/></svg>;
}

function FilterIcon() {
  return <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 5h14M5.5 10h9M8 15h4" strokeLinecap="round"/><circle cx="7" cy="5" r="1.5" fill="white"/><circle cx="12" cy="10" r="1.5" fill="white"/></svg>;
}
