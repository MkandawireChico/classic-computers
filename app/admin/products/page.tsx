import Link from "next/link";
import Image from "next/image";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAdminProducts } from "@/lib/data/admin/products";
import { getCategories } from "@/lib/data/categories";
import { getPublicStorageUrl } from "@/lib/storage";
import { formatMoney } from "@/lib/format/money";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";
import { getMyPermissions } from "@/lib/auth/permissions";
import { DeleteProductButton } from "@/components/admin/delete-product-button";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning"> = {
  draft: "warning",
  published: "success",
  archived: "neutral",
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("products.read");

  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const status = typeof searchParams.status === "string" ? searchParams.status : "active";
  const categoryId = typeof searchParams.category === "string" ? searchParams.category : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const [result, categories, permissions] = await Promise.all([
    listAdminProducts({ query, status, categoryId, page, pageSize: 25 }),
    getCategories(),
    getMyPermissions(),
  ]);

  return (
    <div>
      <AdminPageHeader eyebrow="Commerce · Catalogue" title="Products" description="Manage the catalogue, product information and publication status." action={<Link href="/admin/products/new" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Add product <span aria-hidden="true" className="ml-2">+</span></Link>} />

      <form aria-label="Filter products" className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-surface-border bg-white p-3 shadow-sm sm:p-4" method="get">
        <label className="min-w-[220px] flex-1">
          <span className="sr-only">Search products by name or SKU</span>
          <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search name or SKU…"
          className="min-h-11 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          />
        </label>
        <label>
          <span className="sr-only">Filter by publication status</span>
        <select
          name="status"
          defaultValue={status}
          className="min-h-11 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <option value="active">Non-archived</option>
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        </label>
        <label>
          <span className="sr-only">Filter by category</span>
        <select
          name="category"
          defaultValue={categoryId ?? ""}
          className="min-h-11 rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        </label>
        <button type="submit" className="min-h-11 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-800 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Filter
        </button>
      </form>

      <div role="region" aria-label="Product catalogue results" tabIndex={0} className="overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
        <table aria-label="Product catalogue" className="w-full min-w-[700px] text-sm">
          <thead className="bg-surface-muted text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="p-3">Product</th>
              <th scope="col" className="p-3">SKU</th>
              <th scope="col" className="p-3">Category</th>
              <th scope="col" className="p-3">Price</th>
              <th scope="col" className="p-3">Status</th>
              <th scope="col" className="p-3">Updated</th>
              <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={7} role="status" className="p-6 text-center text-slate-500">
                  No products found.
                </td>
              </tr>
            ) : (
              result.items.map((p) => (
                <tr key={p.id} className="hover:bg-surface-muted">
                  <td className="p-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface-muted">
                        {p.primary_image_path ? (
                          <Image
                            src={getPublicStorageUrl("product-images", p.primary_image_path)}
                            alt=""
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="break-words font-medium text-navy-900">{p.name}</p>
                        <p className="break-words text-xs text-slate-500">{p.brand_name ?? "—"}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="break-all p-3 text-slate-600">{p.sku}</td>
                  <td className="break-words p-3 text-slate-600">{p.category_name ?? "—"}</td>
                  <td className="p-3 text-navy-900">
                    {formatMoney(p.sale_price ?? p.base_price)}
                    {p.sale_price ? <span className="ml-1 text-xs text-slate-400 line-through">{formatMoney(p.base_price)}</span> : null}
                  </td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[p.status] ?? "neutral"}>{p.status}</Badge>
                    {p.is_featured ? <Badge variant="info" className="ml-1">Featured</Badge> : null}
                  </td>
                  <td className="whitespace-nowrap p-3 text-slate-500">
                    <time dateTime={p.updated_at}>{new Date(p.updated_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}</time>
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                    >
                      Edit
                    </Link>
                    {permissions.has("products.delete") ? (
                      <DeleteProductButton productId={p.id} productName={p.name} compact />
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/products" searchParams={searchParams} />
    </div>
  );
}
