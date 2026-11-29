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
  const topCategories = categories.filter((category) => category.parent_id === null);
  const compareCount = getCompareIdsReadOnly().length;

  return (
    <main className="min-h-screen bg-[#f6f8fb]">
      <div className="section-shell pb-16 pt-6 sm:pb-20 sm:pt-8 lg:pb-24">
        <nav aria-label="Breadcrumb" className="mb-8 text-xs font-medium text-slate-500">
          <Link href="/" className="rounded-sm hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Home</Link>
          <span aria-hidden="true" className="mx-2 text-slate-300">/</span>
          <span aria-current="page" className="text-navy-900">Shop</span>
        </nav>

        <header className="grid gap-7 border-b border-slate-200 pb-8 sm:pb-10 lg:grid-cols-[1fr_0.82fr] lg:items-end lg:gap-12">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-brand-800">Classic Computers · Product catalogue</p>
            <h1 className="mt-4 max-w-3xl text-[clamp(2.65rem,5vw,4.6rem)] font-bold leading-[0.98] tracking-[-0.065em] text-navy-950">
              Find the right technology for the work ahead.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
              Browse computers, accessories and ICT equipment. Compare available options, check product details and choose what suits your needs.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_14px_40px_-30px_rgba(9,20,38,0.35)] sm:p-4">
            <p className="mb-3 px-1 text-sm font-bold text-navy-950">What are you looking for?</p>
            <ShopSearch initialQuery={filters.query ?? ""} />
            <p className="mt-3 px-1 text-xs leading-5 text-slate-500">Search by product name, brand or SKU.</p>
          </div>
        </header>

        {topCategories.length > 0 ? (
          <section aria-labelledby="shop-category-heading" className="border-b border-slate-200 py-6 sm:py-7">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Browse the range</p>
                <h2 id="shop-category-heading" className="mt-1 text-lg font-bold tracking-tight text-navy-950">Shop by category</h2>
              </div>
              <span className="text-xs font-medium text-slate-400">{topCategories.length} categories</span>
            </div>
            <nav aria-label="Product categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {topCategories.map((category) => (
                <Link
                  key={category.id}
                  href={`/shop/${category.slug}`}
                  className="group inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-navy-800 transition-all hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {formatCategoryName(category.name)}
                  <span aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700">↗</span>
                </Link>
              ))}
            </nav>
          </section>
        ) : null}

        <div className="flex flex-col gap-3 border-b border-slate-200 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Buying for a business, school or organisation?{" "}
            <Link href="/corporate" className="font-bold text-brand-800 underline decoration-brand-300 underline-offset-4 hover:text-navy-950">Explore corporate supply</Link>
          </p>
          <span className="text-xs text-slate-500">Local product support from Classic Computers</span>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-8 xl:gap-10">
          <aside aria-label="Shop filters" className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_8px_28px_-24px_rgba(9,20,38,0.35)] lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-5">
            <ShopFilters brands={brands} categories={categories} />
          </aside>

          <section aria-label="Products" className="min-w-0">
            <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">The catalogue</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-navy-950" aria-live="polite" aria-atomic="true">
                  {result.total === 0 ? "No matching products" : `${result.total} product${result.total === 1 ? "" : "s"}`}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {result.total > 0 ? "Select a product to view specifications, pricing and availability." : "Try a different search or adjust your filters."}
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                {compareCount > 0 ? (
                  <Link href="/compare" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 px-4 text-sm font-bold text-brand-800 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                    Compare selected ({compareCount})
                  </Link>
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
                <h2 className="mt-5 text-lg font-bold text-navy-950">
                  {hasActiveFilters ? "No products match those filters" : "No products are listed right now"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  {hasActiveFilters
                    ? "Try a different search, remove a filter or return to the full catalogue."
                    : "Please check back soon or contact our team for help finding a product."}
                </p>
                <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                  {hasActiveFilters ? (
                    <Link href="/shop" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      Clear search and filters
                    </Link>
                  ) : null}
                  <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-950 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                    Contact the team
                  </Link>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
