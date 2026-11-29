import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";

export function FeaturedProductsSection({ products }: { products: import("@/types/catalog").ProductListItem[] }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="featured-products-heading" className="relative overflow-hidden bg-[#f1f5fa]">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-0 h-[30rem] w-[30rem] rounded-full bg-brand-100/50 blur-3xl" />
      <div className="section-shell relative py-14 sm:py-[4.5rem] lg:py-24">
        <div className="mb-8 grid gap-6 border-b border-slate-300 pb-8 lg:mb-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-3xl">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-brand-800">From the catalogue</p>
            <h2 id="featured-products-heading" className="mt-4 max-w-2xl text-[clamp(2.25rem,4vw,3.65rem)] font-bold leading-[1.02] tracking-[-0.065em] text-navy-950">
              Equipment worth a closer look.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
              A selection of products available from Classic Computers. Open a listing for detailed specifications, pricing and availability.
            </p>
          </div>
          <Link href="/shop" className="inline-flex min-h-12 items-center justify-center gap-4 self-start rounded-xl bg-navy-950 px-5 text-sm font-bold text-white transition-all hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 lg:self-end">
            Browse the catalogue <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <ProductGrid products={products} />
        <div className="mt-8 flex flex-col justify-between gap-3 border-t border-slate-300 pt-6 text-sm sm:flex-row sm:items-center">
          <span className="text-slate-600">Need a particular model, specification or quantity?</span>
          <Link href="/contact" className="inline-flex w-fit items-center gap-2 font-bold text-brand-800 transition-colors hover:text-navy-950">
            Speak with our team <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
