import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getCategoryBySlug, normalizeShopCategorySlug } from "@/lib/data/categories";
import { searchShop } from "@/lib/data/products";
import { getBrands } from "@/lib/data/brands";
import { getCategories } from "@/lib/data/categories";
import { ShopProductResults } from "@/components/storefront/shop-product-results";
import { ShopFilters } from "@/components/storefront/shop-filters";
import { SortSelect } from "@/components/storefront/sort-select";
import { ShopSearch } from "@/components/storefront/shop-search";
import { parseShopSearchParams } from "@/lib/shop-params";
import { formatCategoryName } from "@/lib/format/category";
import { getCompareIdsReadOnly } from "@/lib/services/compare";
import { CategoryInterestTracker } from "@/components/storefront/analytics-page-tracker";

interface Params {
  category: string;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const normalizedCategory = normalizeShopCategorySlug(params.category);
  const category = await getCategoryBySlug(normalizedCategory);
  if (!category) return {};

  return {
    title: category.name,
    description: `Shop ${category.name} at Classic Computers LLC, Blantyre — genuine products, local warranty and support.`,
    alternates: { canonical: `/shop/${category.slug}` },
  };
}

export default async function CategoryShopPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const normalizedCategory = normalizeShopCategorySlug(params.category);

  if (params.category.toLowerCase() === "laptops" || params.category.toLowerCase() === "laptop") {
    redirect(`/shop/${normalizedCategory}`);
  }

  if (params.category.toLowerCase() === "phones" || params.category.toLowerCase() === "phone") {
    redirect(`/shop?q=phone`);
  }

  const category = await getCategoryBySlug(normalizedCategory);
  if (!category) notFound();
  const categoryName = formatCategoryName(category.name);

  if (searchParams.page !== undefined) {
    const queryParams = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page") continue;
      if (Array.isArray(value)) value.forEach((item) => queryParams.append(key, item));
      else if (typeof value === "string") queryParams.set(key, value);
    }
    const query = queryParams.toString();
    redirect(query ? `/shop/${category.slug}?${query}` : `/shop/${category.slug}`);
  }

  const filters = parseShopSearchParams(searchParams, { categorySlug: category.slug });
  const [result, brands, categories] = await Promise.all([
    searchShop({ ...filters, page: 1, pageSize: 24 }),
    getBrands(),
    getCategories(),
  ]);
  const hasActiveFilters = Boolean(filters.query || filters.brandSlugs?.length || filters.minPrice !== undefined || filters.maxPrice !== undefined || filters.availableOnly);
  const compareCount = getCompareIdsReadOnly().length;

  return (
    <main className="min-h-screen bg-surface-muted">
      <div className="section-shell py-6 sm:py-9 lg:py-11">
      <CategoryInterestTracker categoryId={category.id} />
      <nav aria-label="Breadcrumb" className="mb-5 text-xs font-medium text-slate-500">
        <Link href="/shop" className="rounded-sm hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Shop</Link>
        <span aria-hidden="true" className="mx-2 text-slate-300">/</span>
        <span aria-current="page" className="text-navy-800">{categoryName}</span>
      </nav>
      <header className="grid gap-7 border-b border-slate-200 pb-8 sm:pb-10 lg:grid-cols-[1fr_0.82fr] lg:items-end lg:gap-12">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-brand-800">Classic Computers · Product category</p>
          <h1 className="mt-4 text-[clamp(2.65rem,5vw,4.6rem)] font-bold leading-[0.98] tracking-[-0.065em] text-navy-950">{categoryName}</h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">Explore available {categoryName.toLowerCase()} from Classic Computers. Compare options, review product details and check availability.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_14px_40px_-30px_rgba(9,20,38,0.35)] sm:p-4">
          <p className="mb-3 px-1 text-sm font-bold text-navy-950">Search this catalogue</p>
          <ShopSearch initialQuery={filters.query ?? ""} />
          <p className="mt-3 px-1 text-xs leading-5 text-slate-500">Search by product name, brand or SKU.</p>
        </div>
      </header>

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-7 xl:gap-9">
        <aside aria-label="Filters" className="h-fit rounded-2xl border border-surface-border bg-white p-4 shadow-sm lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-5">
          <ShopFilters brands={brands} categories={categories} />
        </aside>

        <section aria-label="Products" className="min-w-0">
          <div className="mb-5 flex flex-col items-stretch justify-between gap-4 rounded-xl border border-surface-border bg-white px-4 py-3.5 shadow-sm sm:flex-row sm:items-center lg:px-5">
            <div>
              <p className="text-sm font-semibold text-navy-900" aria-live="polite" aria-atomic="true">
                {result.total === 0 ? "No matching products" : `${result.total} product${result.total === 1 ? "" : "s"} found` }
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {result.total > 0
                  ? "Browse this category and load more products without leaving the page."
                  : "Try a different search or adjust your filters."}
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 border-t border-slate-100 pt-3 sm:w-auto sm:flex-row sm:items-center sm:border-0 sm:pt-0">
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
            <div className="rounded-3xl border border-dashed border-surface-border bg-white px-6 py-14 text-center sm:px-10">
              <h2 className="text-lg font-bold text-navy-950">
                {hasActiveFilters ? "No products match those filters" : "No " + categoryName.toLowerCase() + " available right now"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {hasActiveFilters ? "Try a different search, remove a filter or return to the full category." : "Please check back soon or contact our team for help finding a product."}
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                {hasActiveFilters ? <Link href={"/shop/" + category.slug} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Clear search and filters</Link> : null}
                <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-surface-border bg-white px-5 text-sm font-semibold text-navy-900 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Contact the team</Link>
              </div>
            </div>
          )}



        </section>
      </div>
      </div>
    </main>
  );
}
