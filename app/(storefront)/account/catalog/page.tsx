import Link from "next/link";
import { ProductGrid } from "@/components/product/product-grid";
import { Pagination } from "@/components/storefront/pagination";
import { searchShop } from "@/lib/data/products";

export default async function AccountCatalogPage({
  searchParams,
}: {
  searchParams: { q?: string; page?: string };
}) {
  const query = typeof searchParams?.q === "string" ? searchParams.q.trim().slice(0, 100) : "";
  const requestedPage = Number.parseInt(searchParams?.page ?? "1", 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = await searchShop({ query, page, pageSize: 24, sort: "featured" });
  const paginationParams = query ? { q: query } : {};

  return (
    <div className="space-y-7">
      <header className="rounded-[1.6rem] border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,55,120,0.06)] sm:p-8">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer catalogue</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Browse products</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Explore computers, accessories and ICT equipment from your customer workspace. Open a product to review its details, pricing and availability.</p>
        <form action="/account/catalog" method="get" className="mt-6 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="account-catalog-search" className="sr-only">Search products</label>
          <input id="account-catalog-search" name="q" defaultValue={query} placeholder="Search by product, brand or SKU" className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100" />
          <button type="submit" className="min-h-12 rounded-xl bg-blue-700 px-6 text-sm font-extrabold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">Search catalogue</button>
          {query ? <Link href="/account/catalog" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-600 hover:bg-slate-50">Clear</Link> : null}
        </form>
      </header>
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-extrabold text-slate-950">{query ? "Search results" : "Available products"}</h2><p className="mt-1 text-sm text-slate-500">{result.total} product{result.total === 1 ? "" : "s"} found</p></div><Link href="/account/wishlist" className="text-sm font-bold text-blue-800 underline decoration-blue-300 underline-offset-4">View your wishlist</Link></div>
        <ProductGrid products={result.items} mode="catalog" emptyMessage={query ? "No products matched your search." : "No products are available in the catalogue right now."} />
        <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/account/catalog" searchParams={paginationParams} />
      </section>
      <p className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-5 text-slate-600">Product details and checkout are handled through the secure product pages. Your orders and documents stay available in this account workspace.</p>
    </div>
  );
}
