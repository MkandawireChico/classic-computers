"use client";

import { useEffect, useRef, useState } from "react";
import { ProductGrid } from "@/components/product/product-grid";
import { loadMoreShopProducts } from "@/app/(storefront)/shop/actions";
import type { ProductListItem, ShopFilters } from "@/types/catalog";

export function ShopProductResults({
  initialProducts,
  total,
  filters,
}: {
  initialProducts: ProductListItem[];
  total: number;
  filters: ShopFilters;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const requestVersion = useRef(0);

  // A new search, filter, sort or category navigation supplies a new result
  // set. Reset the accumulated list so products from the previous query do
  // not remain visible or get mixed into the new result set.
  useEffect(() => {
    requestVersion.current += 1;
    setProducts(initialProducts);
    setPage(1);
    setError(null);
    setIsPending(false);
  }, [initialProducts, total, filters]);

  const hasMore = products.length < total;

  function loadMore() {
    if (isPending || !hasMore) return;
    setError(null);
    setIsPending(true);
    const requestVersionAtStart = requestVersion.current;
    void (async () => {
      try {
        const result = await loadMoreShopProducts(filters, page + 1);
        if (requestVersionAtStart !== requestVersion.current) return;
        setProducts((current) => {
          const existingIds = new Set(current.map((product) => product.id));
          return [...current, ...result.items.filter((product) => !existingIds.has(product.id))];
        });
        setPage(result.page);
      } catch {
        if (requestVersionAtStart === requestVersion.current) {
          setError("We could not load more products. Please try again.");
        }
      } finally {
        if (requestVersionAtStart === requestVersion.current) {
          setIsPending(false);
        }
      }
    })();
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500" aria-live="polite" aria-atomic="true">
          Showing {products.length} of {total} products
        </p>
        <p className="text-[11px] text-slate-500">Prices in MWK, excluding VAT and PPDA</p>
      </div>

      <ProductGrid products={products} mode="catalog" searchResults={Boolean(filters.query)} />

      {hasMore ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-surface-border bg-white px-4 py-6 text-center">
          <p className="text-xs text-slate-500">
            {total - products.length} more product{total - products.length === 1 ? "" : "s"} in the catalogue
          </p>
          <button
            type="button"
            onClick={loadMore}
            disabled={isPending}
            className="inline-flex min-h-11 min-w-44 items-center justify-center rounded-xl bg-navy-900 px-6 text-sm font-bold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
          >
            {isPending ? "Loading products…" : "Load more products"}
          </button>
          {error ? <p role="alert" className="text-xs font-medium text-red-700">{error}</p> : null}
        </div>
      ) : total > 24 ? (
        <p className="mt-8 text-center text-xs font-medium text-slate-500" role="status">
          You have reached the end of the catalogue.
        </p>
      ) : null}
    </div>
  );
}
