import { ProductGrid } from "./product-grid";
import type { ProductListItem } from "@/types/catalog";

export function RelatedProducts({ products }: { products: ProductListItem[] }) {
  if (products.length === 0) return null;

  return (
    <section id="related-products" className="mt-10 scroll-mt-28 border-t border-surface-border pt-8 sm:mt-14 sm:pt-10 lg:mt-16 lg:pt-12" aria-labelledby="related-heading">
      <h2 id="related-heading" className="mb-5 text-xl font-extrabold tracking-tight text-navy-950 sm:mb-6 sm:text-2xl">
        More from this category
      </h2>
      <ProductGrid products={products} />
    </section>
  );
}
