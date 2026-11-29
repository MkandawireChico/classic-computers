"use server";

import { searchShop } from "@/lib/data/products";
import type { ShopFilters, ShopResult } from "@/types/catalog";

export async function loadMoreShopProducts(
  filters: ShopFilters,
  requestedPage: number,
): Promise<ShopResult> {
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 1
    ? Math.min(requestedPage, 1000)
    : 2;

  const allowedSorts = new Set(["featured", "newest", "price_asc", "price_desc", "name"]);
  const safeFilters: ShopFilters = {
    categorySlug: typeof filters.categorySlug === "string" ? filters.categorySlug.slice(0, 120) : undefined,
    brandSlugs: Array.isArray(filters.brandSlugs)
      ? filters.brandSlugs.filter((slug): slug is string => typeof slug === "string").slice(0, 50)
      : undefined,
    minPrice: Number.isFinite(filters.minPrice) && (filters.minPrice ?? -1) >= 0 ? filters.minPrice : undefined,
    maxPrice: Number.isFinite(filters.maxPrice) && (filters.maxPrice ?? -1) >= 0 ? filters.maxPrice : undefined,
    availableOnly: filters.availableOnly === true,
    query: typeof filters.query === "string" ? filters.query.slice(0, 160) : undefined,
    sort: allowedSorts.has(filters.sort ?? "") ? filters.sort : "featured",
    page,
    pageSize: 24,
  };

  return searchShop(safeFilters);
}
