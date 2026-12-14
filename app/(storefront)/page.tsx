import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyPermissions } from "@/lib/auth/permissions";
import { getCategories } from "@/lib/data/categories";
import { getFeaturedProducts } from "@/lib/data/products";
import { formatCategoryName } from "@/lib/format/category";
import { getPublicStorageUrl } from "@/lib/storage";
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
  const heroProduct = featuredProducts.find((product) => product.primary_image) ?? featuredProducts[0];
  const heroImage = heroProduct?.primary_image
    ? getPublicStorageUrl("product-images", heroProduct.primary_image.storage_path)
    : null;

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

      <section aria-labelledby="home-hero-heading" className="relative isolate overflow-hidden border-b border-slate-100 bg-[#f2f7fc]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_18%,rgba(39,151,218,0.16),transparent_38%),linear-gradient(115deg,#f7faff_0%,#edf5fc_55%,#f8fbff_100%)]" />
        <div className="section-shell grid min-h-[520px] gap-10 py-12 sm:py-16 lg:min-h-[590px] lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12 lg:py-20">
          <div className="relative z-10 max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-800 shadow-sm sm:text-xs">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-600" />
              Classic Computers · Blantyre, Malawi
            </p>
            <h1 id="home-hero-heading" className="mt-6 max-w-2xl text-[clamp(2.65rem,5.6vw,5.1rem)] font-bold leading-[0.99] tracking-[-0.07em] text-[#10243a]">
              Computers and ICT solutions for work, study and business.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Shop computers and accessories, access technical support, or source equipment for your organisation in Malawi.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/shop" className="inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white shadow-[0_12px_24px_-14px_rgba(8,114,178,0.8)] transition-all hover:-translate-y-0.5 hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                Shop Products <span aria-hidden="true">↗</span>
              </Link>
              <Link href="/corporate" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white/90 px-6 py-3 text-sm font-bold text-[#173653] transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
                Business solutions
              </Link>
            </div>
            <div className="mt-9 grid max-w-xl grid-cols-3 gap-3 border-t border-brand-100 pt-6">
              <div>
                <p className="text-sm font-extrabold text-[#173653] sm:text-base">Computers & Accessories</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500 sm:text-xs">Browse our product range</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#173653] sm:text-base">Repairs & Support</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500 sm:text-xs">Get help with your equipment</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#173653] sm:text-base">Business & Institutional Supply</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500 sm:text-xs">Discuss your equipment requirements</p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[610px] lg:ml-auto">
            <div aria-hidden="true" className="absolute -right-5 -top-5 h-28 w-28 rounded-full border border-brand-200 sm:-right-8 sm:-top-8 sm:h-40 sm:w-40" />
            <div aria-hidden="true" className="absolute -bottom-5 -left-5 h-28 w-28 rounded-full bg-[#dceefa] sm:-bottom-8 sm:-left-8 sm:h-40 sm:w-40" />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-white bg-white p-3 shadow-[0_30px_80px_-42px_rgba(25,76,116,0.34)] sm:rounded-[2rem] sm:p-4">
              <div className="relative flex aspect-[5/4] items-center justify-center overflow-hidden rounded-[1.25rem] bg-[radial-gradient(ellipse_at_50%_42%,#ffffff_0%,#edf5fb_58%,#e3eff8_100%)] sm:rounded-[1.5rem]">
                {heroImage ? (
                  <Link href={heroProduct ? `/product/${heroProduct.slug}` : "/shop"} aria-label={heroProduct ? `View ${heroProduct.name}` : "Browse products"} className="absolute inset-0 flex items-center justify-center p-8 sm:p-12">
                    <Image src={heroImage} alt={heroProduct?.primary_image?.alt_text?.trim() || heroProduct?.name || "Featured computer from Classic Computers"} fill priority sizes="(max-width: 1023px) 100vw, 48vw" className="object-contain p-8 transition-transform duration-500 hover:scale-[1.035] sm:p-12" />
                  </Link>
                ) : (
                  <div className="px-8 text-center">
                    <div aria-hidden="true" className="mx-auto flex h-28 w-40 items-center justify-center rounded-2xl border border-brand-200 bg-white text-brand-700 shadow-sm sm:h-36 sm:w-52">
                      <svg viewBox="0 0 120 90" className="h-20 w-28 sm:h-24 sm:w-36" fill="none"><rect x="15" y="8" width="90" height="58" rx="5" stroke="currentColor" strokeWidth="3"/><path d="M5 76h110l-9 8H14l-9-8Z" fill="currentColor" opacity=".18" stroke="currentColor" strokeWidth="2"/><path d="M48 76h24" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>
                    </div>
                    <p className="mt-5 text-sm font-bold text-[#173653]">Technology made practical</p>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2 px-2 pb-1 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-700">Featured computer</p>
                  <p className="mt-1 truncate text-sm font-bold text-[#173653]">{heroProduct?.name ?? "Computers, accessories and ICT equipment"}</p>
                </div>
                <Link href="/shop" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-[#eaf4fb] px-4 text-xs font-bold text-brand-800 transition-colors hover:bg-brand-100">View Products ↗</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {topCategories.length > 0 ? (
        <section aria-labelledby="quick-categories-heading" className="border-b border-slate-100 bg-white">
          <div className="section-shell py-10 sm:py-12">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                
                <h2 id="quick-categories-heading" className="mt-2 text-2xl font-bold tracking-[-0.045em] text-[#10243a] sm:text-3xl">Shop by category</h2>
              </div>
              <Link href="/shop" className="text-sm font-bold text-brand-800 hover:text-brand-900">View all products ↗</Link>
            </div>
            <nav aria-label="Popular product categories" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {topCategories.slice(0, 10).map((category) => (
                <Link
                  key={category.id}
                  href={`/shop/${category.slug}`}
                  className="group flex min-h-[132px] flex-col justify-between rounded-2xl border border-[#d8e8f5] bg-[#f2f8fd] p-4 shadow-[0_5px_18px_-14px_rgba(23,75,116,0.35)] transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:bg-[#eaf4fc] hover:shadow-[0_16px_28px_-18px_rgba(23,75,116,0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:min-h-[148px] sm:p-5"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white bg-white text-brand-800 shadow-sm">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="13" rx="2" />
                        <path d="M8 21h8M12 17v4M2 19h20" />
                      </svg>
                    </span>
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-800 shadow-sm transition-all group-hover:bg-brand-700 group-hover:text-white">↗</span>
                  </span>
                  <span className="mt-5 block text-base font-extrabold leading-5 tracking-[-0.02em] text-[#173653] sm:text-lg">{formatCategoryName(category.name)}</span>
                  <span className="mt-1 block text-xs font-semibold text-brand-800">Shop category</span>
                </Link>
              ))}
            </nav>
          </div>
        </section>
      ) : null}

      {featuredProducts.length > 0 ? (
        <section aria-labelledby="home-featured-heading" className="border-b border-slate-100 bg-[#f7faff]">
          <div className="section-shell py-12 sm:py-14 lg:py-16">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700">Selected for you</p>
                <h2 id="home-featured-heading" className="mt-2 text-2xl font-bold tracking-[-0.045em] text-[#10243a] sm:text-3xl">Featured products</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Explore computers and ICT equipment from our current range.</p>
              </div>
              <Link href="/shop" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-brand-200 bg-white px-4 text-sm font-bold text-brand-800 transition-colors hover:border-brand-400 hover:bg-brand-50">View All Products <span aria-hidden="true">↗</span></Link>
            </div>
            <ProductGrid products={featuredProducts} mode="featured" />
          </div>
        </section>
      ) : null}

      {categoriesWithChildren.length > 0 ? (
        <section aria-labelledby="all-categories-heading" className="border-b border-slate-100 bg-white">
          <div className="section-shell py-12 sm:py-14">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                
                <h2 id="all-categories-heading" className="mt-2 text-2xl font-bold tracking-[-0.045em] text-[#10243a] sm:text-3xl">Explore equipment types</h2>
              </div>
              <Link href="/shop" className="text-sm font-bold text-brand-800 hover:text-brand-900">Open full catalogue ↗</Link>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {categoriesWithChildren.map((category) => (
                <details key={category.id} className="group rounded-2xl border border-slate-200 bg-[#fbfdff] open:border-brand-200 open:bg-white">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-sm font-bold text-[#173653] marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
                    <span>{formatCategoryName(category.name)}</span>
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-100 bg-[#f1f8fd] text-brand-800 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-4">
                    <Link href={`/shop/${category.slug}`} className="rounded-full bg-[#eaf4fb] px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100">All {formatCategoryName(category.name)}</Link>
                    {category.children.map((child) => (
                      <Link key={child.id} href={`/shop/${child.slug}`} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800">{formatCategoryName(child.name)}</Link>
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
