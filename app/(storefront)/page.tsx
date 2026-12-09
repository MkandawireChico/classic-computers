import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyPermissions } from "@/lib/auth/permissions";
import { getCategories } from "@/lib/data/categories";
import { getFeaturedProducts } from "@/lib/data/products";
import { formatCategoryName } from "@/lib/format/category";
import { ShopSearch } from "@/components/storefront/shop-search";
import { ProductGrid } from "@/components/product/product-grid";
import { ServicesSection } from "@/components/storefront/services-section";
import { CorporateSupplySection } from "@/components/storefront/corporate-supply-section";
import { ReviewsSection } from "@/components/storefront/reviews-section";

export const metadata: Metadata = {
  title: "Computers & ICT Equipment in Malawi",
  description: "Shop laptops, desktop computers, printers, accessories and ICT equipment from Classic Computers LLC in Blantyre, Malawi. Business supply, rentals and repairs.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    const permissions = await getMyPermissions();
    if (permissions.size > 0) redirect("/admin");
  }

  const [categories, featuredProducts] = await Promise.all([
    getCategories(),
    getFeaturedProducts(4),
  ]);
  const validCategories = categories.filter((category) => category.name.trim() && category.slug.trim());
  const topCategories = validCategories.filter((category) => category.parent_id === null);
  const childCategories = validCategories.filter((category) => category.parent_id !== null);
  const categoriesWithChildren = topCategories
    .map((category) => ({
      ...category,
      children: childCategories.filter((child) => child.parent_id === category.id),
    }))
    .filter((category) => category.children.length > 0);

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Classic Computers",
    alternateName: ["Classic Computers LLC", "classiccomputers.mw"],
    url: "https://classiccomputers.mw/",
  };

  return (
    <main className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      <section aria-labelledby="home-search-heading" className="relative overflow-hidden border-b border-slate-200 bg-[#f7f9fc]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(59,130,246,0.10),transparent_52%)]" />
        <div className="section-shell relative flex min-h-[390px] flex-col items-center justify-center py-14 text-center sm:min-h-[440px] sm:py-20 lg:min-h-[480px]">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-brand-800 sm:text-xs">CLASSIC COMPUTERS · BLANTYRE, MALAWI</p>
          <h1 id="home-search-heading" className="mt-4 max-w-3xl text-[clamp(2.25rem,5vw,4.35rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
            What are you looking for?
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
            Search our catalogue for laptops, computers, accessories and ICT equipment.
          </p>
          <div className="mt-8 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.32)] sm:mt-9 sm:rounded-full sm:p-2.5">
            <ShopSearch initialQuery="" />
          </div>
          <p className="mt-3 text-[11px] text-slate-500">Search by product name, brand or model.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-600">
            <Link href="/shop" className="transition-colors hover:text-brand-800">Browse all products <span aria-hidden="true">↗</span></Link>
            <Link href="/corporate" className="transition-colors hover:text-brand-800">Business and bulk orders</Link>
            <Link href="/contact" className="transition-colors hover:text-brand-800">Get assistance</Link>
          </div>
        </div>
      </section>

      {topCategories.length > 0 ? (
        <section aria-labelledby="quick-categories-heading" className="border-b border-slate-200 bg-white">
          <div className="section-shell py-5 sm:py-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="quick-categories-heading" className="text-xs font-bold uppercase tracking-[0.13em] text-navy-900">Browse popular categories</h2>
              <Link href="/shop" className="shrink-0 text-xs font-bold text-brand-800 hover:text-navy-950">View catalogue ↗</Link>
            </div>
            <nav aria-label="Popular product categories" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {topCategories.slice(0, 8).map((category) => (
                <Link key={category.id} href={`/shop/${category.slug}`} className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-slate-200 bg-[#f8fafc] px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                  {formatCategoryName(category.name)}
                </Link>
              ))}
            </nav>
          </div>
        </section>
      ) : null}

      {featuredProducts.length > 0 ? (
        <section aria-labelledby="home-featured-heading" className="border-b border-slate-200 bg-[#f6f8fb]">
          <div className="section-shell py-10 sm:py-12 lg:py-14">
            <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-800">From our catalogue</p>
                <h2 id="home-featured-heading" className="mt-2 text-2xl font-bold tracking-[-0.045em] text-navy-950 sm:text-3xl">Products to get you started.</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">A selection of listed products. Open any item for specifications, pricing and availability.</p>
              </div>
              <Link href="/shop" className="inline-flex min-h-10 w-fit items-center gap-2 text-sm font-bold text-brand-800 hover:text-navy-950">Explore all products <span aria-hidden="true">↗</span></Link>
            </div>
            <ProductGrid products={featuredProducts} mode="featured" />
          </div>
        </section>
      ) : null}

      {categoriesWithChildren.length > 0 ? (
        <section aria-labelledby="all-categories-heading" className="border-b border-slate-200 bg-white">
          <div className="section-shell py-10 sm:py-12">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-800">Explore by equipment type</p>
                <h2 id="all-categories-heading" className="mt-2 text-2xl font-bold tracking-[-0.045em] text-navy-950 sm:text-3xl">Find a specific category.</h2>
              </div>
              <Link href="/shop" className="text-sm font-bold text-brand-800 hover:text-navy-950">Open full catalogue ↗</Link>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {categoriesWithChildren.map((category) => (
                <details key={category.id} className="group rounded-xl border border-slate-200 bg-[#fbfcfe] open:bg-white">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-sm font-bold text-navy-950 marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
                    <span>{formatCategoryName(category.name)}</span>
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-brand-800 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-4">
                    <Link href={`/shop/${category.slug}`} className="rounded-full bg-brand-50 px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100">All {formatCategoryName(category.name)}</Link>
                    {category.children.map((child) => (
                      <Link key={child.id} href={`/shop/${child.slug}`} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800">{formatCategoryName(child.name)}</Link>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <ServicesSection />
      <CorporateSupplySection />
      <ReviewsSection />
    </main>
  );
}
