import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAdminReviews } from "@/lib/data/admin/reviews";
import { ReviewRow } from "@/components/admin/review-row";
import { Pagination } from "@/components/storefront/pagination";
import { getMyPermissions } from "@/lib/auth/permissions";

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("reviews.read");
  const permissions = await getMyPermissions();
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const result = await listAdminReviews(status, page, 25);

  return (
    <div>
      <AdminPageHeader eyebrow="Commerce · Customer feedback" title="Reviews" description="Moderate product reviews and maintain storefront trust." />

      <form className="mb-4 flex flex-wrap gap-2" method="get" aria-label="Filter reviews">
        <label className="sr-only" htmlFor="review-status-filter">Filter reviews by status</label>
        <select id="review-status-filter" name="status" defaultValue={status ?? ""} className="min-h-11 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-brand-300 focus-visible:ring-2 focus-visible:ring-brand-500/30">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="hidden">Hidden</option>
        </select>
        <button type="submit" className="min-h-11 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-900 outline-none transition hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-500/30">
          Filter
        </button>
      </form>

      <div className="rounded-card border border-surface-border bg-white">
        {result.items.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500" role="status">No reviews match the selected status.</p>
        ) : (
          result.items.map((review) => <ReviewRow key={review.id} review={review} canModerate={permissions.has("reviews.moderate")} />)
        )}
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/reviews" searchParams={searchParams} />
    </div>
  );
}
