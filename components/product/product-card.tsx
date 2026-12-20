import Image from "next/image";
import { formatMoney } from "@/lib/format/money";
import { getPublicStorageUrl } from "@/lib/storage";
import { StockBadge } from "./stock-badge";
import { Badge } from "@/components/ui/badge";
import { formatCategoryName } from "@/lib/format/category";
import type { ProductListItem } from "@/types/catalog";
import { TrackedProductLink } from "./tracked-product-link";
import { CompareToggle } from "./compare-toggle";

export function ProductCard({
  product,
  variant = "default",
  searchResult = false,
}: {
  product: ProductListItem;
  variant?: "default" | "catalog" | "featured";
  searchResult?: boolean;
}) {
  const isCatalog = variant === "catalog";
  const isFeatured = variant === "featured";
  const imageUrl = product.primary_image
    ? getPublicStorageUrl("product-images", product.primary_image.storage_path)
    : null;
  const hasListedPrice = Number.isFinite(product.display_price) && product.display_price > 0;
  const hasRegularPrice = Number.isFinite(product.regular_price) && product.regular_price > 0;
  const onSale = hasListedPrice && hasRegularPrice && product.display_price < product.regular_price;
  const discountPercent = onSale
    ? Math.round((1 - product.display_price / product.regular_price) * 100)
    : null;

  return (
    <article className="group relative h-full">
      <TrackedProductLink
        href={"/product/" + product.slug + (isCatalog ? "?source=account" : "")}
        productId={product.id}
        trackSearchResult={searchResult}
        ariaLabel={`View ${product.name}`}
        className="flex h-full flex-col overflow-hidden rounded-2xl border border-surface-border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_16px_36px_-24px_rgba(9,20,38,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        <div className={`relative w-full overflow-hidden border-b border-surface-border bg-[#f5f7fa] ${isFeatured ? "aspect-[4/3]" : "aspect-[5/4]"}`}>
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.primary_image?.alt_text?.trim() || product.name}
              fill
              sizes={isFeatured
                ? "(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 25vw"
                : "(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"}
              className={`object-contain transition-transform duration-300 group-hover:scale-[1.025] ${isFeatured ? "p-6 sm:p-7" : "p-5"}`}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#f5f7fa] text-slate-300">
              <svg width="48" height="42" viewBox="0 0 40 32" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="36" height="24" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M14 30h12M20 26v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="text-[11px] font-medium text-slate-500">Image unavailable</span>
            </div>
          )}
          <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
            {isCatalog && product.is_featured ? <Badge variant="info">Featured</Badge> : null}
            {onSale && discountPercent ? <Badge variant="danger">Save {discountPercent}%</Badge> : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-[1.125rem]">
          <div className="flex min-h-5 min-w-0 items-center justify-between gap-2">
            {product.brand
              ? <span className="min-w-0 truncate text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 sm:text-[11px]">{product.brand.name}</span>
              : <span className="text-[10px] font-medium text-slate-400">Classic Computers</span>}
            {isCatalog && product.category
              ? <span className="min-w-0 max-w-[46%] truncate rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-500">{formatCategoryName(product.category.name)}</span>
              : null}
          </div>

          <h3 className={`mt-2 line-clamp-2 text-base font-bold leading-[1.4] text-[#173653] ${isFeatured ? "min-h-[2.8rem]" : "min-h-[2.75rem]"}`}>
            {product.name}
          </h3>

          {isCatalog ? <p className="mt-1 truncate text-[10px] font-medium tracking-wide text-slate-400">SKU: {product.sku}</p> : null}

          <div className="mt-auto pt-4">
            <div className="flex min-h-[4.75rem] items-center justify-between gap-3 rounded-xl bg-[#f4f8fc] px-3 py-2.5">
              <div className="flex min-w-0 flex-col">
                {hasListedPrice ? (
                  <>
                    {onSale ? (
                      <>
                        <span className="break-words text-xl font-extrabold leading-tight text-brand-700">{product.has_active_variants ? "From " : ""}{formatMoney(product.display_price)}</span>
                        <span className="mt-1 text-xs font-medium text-slate-400 line-through">{formatMoney(product.regular_price)}</span>
                      </>
                    ) : (
                      <span className="break-words text-xl font-extrabold leading-tight text-[#173653]">{product.has_active_variants ? "From " : ""}{formatMoney(product.display_price)}</span>
                    )}
                    {product.has_active_variants ? <span className="mt-1 text-[10px] font-medium text-slate-500">Price varies by option</span> : null}
                  </>
                ) : (
                  <>
                    <span className="text-sm font-extrabold leading-tight text-navy-950 sm:text-base">Pricing on request</span>
                    <span className="mt-1 text-[10px] font-medium text-slate-500">Ask us for a quotation</span>
                  </>
                )}
              </div>
              {product.condition !== "new" ? (
                <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-slate-600">{product.condition}</span>
              ) : null}
            </div>

            <div className="mt-3 flex min-h-10 items-center justify-between gap-2 border-t border-surface-border pt-3">
              <div className="min-w-0">
                <StockBadge status={product.inventory_status} />
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-700 transition-colors group-hover:text-brand-900">
                View product
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5">
                  <path d="M3.25 8h9.5m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </TrackedProductLink>
      <div className="absolute right-3 top-3 z-20">
        <CompareToggle productId={product.id} compact={isFeatured} />
      </div>
    </article>
  );
}
