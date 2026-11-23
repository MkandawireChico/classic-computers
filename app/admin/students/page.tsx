import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listAdminStudentVerifications } from "@/lib/data/admin/students";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger"> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  expired: "neutral",
};

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("students.read");
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const result = await listAdminStudentVerifications(status, page, 25);

  return (
    <div>
      <AdminPageHeader eyebrow="Operations · Student programme" title="Student Verification" description="Review student applications and verification decisions." />

      <form className="mb-4 flex flex-wrap gap-2" method="get" aria-label="Filter student verifications">
        <label className="sr-only" htmlFor="student-status-filter">Filter student verifications by status</label>
        <select id="student-status-filter" name="status" defaultValue={status ?? ""} className="min-h-11 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-brand-300 focus-visible:ring-2 focus-visible:ring-brand-500/30">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
        </select>
        <button type="submit" className="min-h-11 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-900 outline-none transition hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-500/30">
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm">
        <table aria-label="Student verification applications" className="w-full min-w-[600px] text-sm">
          <thead className="bg-surface-muted text-left text-xs uppercase text-slate-500">
            <tr>
              <th scope="col" className="p-3">Name</th>
              <th scope="col" className="p-3">Institution</th>
              <th scope="col" className="p-3">Submitted</th>
              <th scope="col" className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500" role="status">
                  No verifications found.
                </td>
              </tr>
            ) : (
              result.items.map((v) => (
                <tr key={v.id} className="transition-colors hover:bg-surface-muted">
                  <td className="p-3">
                    <Link href={`/admin/students/${v.id}`} className="rounded-sm font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                      {v.full_name}
                    </Link>
                  </td>
                  <td className="p-3 text-slate-600">{v.institution}</td>
                  <td className="p-3 text-slate-500">
                    {new Date(v.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}
                  </td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[v.status] ?? "neutral"}>{v.status}</Badge>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/students" searchParams={searchParams} />
    </div>
  );
}
