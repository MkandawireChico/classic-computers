import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { listGeneralEnquiries, listCorporateEnquiries } from "@/lib/data/admin/enquiries";
import { GeneralEnquiryRow } from "@/components/admin/general-enquiry-row";
import { CorporateEnquiryRow } from "@/components/admin/corporate-enquiry-row";
import { Pagination } from "@/components/storefront/pagination";

export default async function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("customers.read");

  const requestedTab = typeof searchParams.tab === "string" ? searchParams.tab : "general";
  const tab = requestedTab === "corporate" ? "corporate" : "general";
  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const generalResult = tab === "general" ? await listGeneralEnquiries(status, page, 25) : null;
  const corporateResult = tab === "corporate" ? await listCorporateEnquiries(status, page, 25) : null;

  return (
    <div>
      <AdminPageHeader eyebrow="Operations · Customer requests" title="Enquiries" description="Review incoming customer and corporate requests." />

      <nav aria-label="Enquiry type" className="mb-4 flex flex-wrap gap-2 border-b border-surface-border">
        <Link href="/admin/enquiries?tab=general" aria-current={tab === "general" ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-t-md px-3 py-2 text-sm outline-none transition-colors hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${tab === "general" ? "border-b-2 border-brand-500 font-semibold text-navy-950" : "text-slate-500"}`}>
          General
        </Link>
        <Link href="/admin/enquiries?tab=corporate" aria-current={tab === "corporate" ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-t-md px-3 py-2 text-sm outline-none transition-colors hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${tab === "corporate" ? "border-b-2 border-brand-500 font-semibold text-navy-950" : "text-slate-500"}`}>
          Corporate
        </Link>
      </nav>

      {tab === "general" && generalResult ? (
        <>
          <section aria-label="General enquiry results" className="rounded-card border border-surface-border bg-white">
            {generalResult.items.length === 0 ? (
              <p role="status" className="p-6 text-center text-sm text-slate-500">No general enquiries found.</p>
            ) : (
              generalResult.items.map((e) => <GeneralEnquiryRow key={e.id} enquiry={e} />)
            )}
          </section>
          <Pagination page={generalResult.page} pageSize={generalResult.pageSize} total={generalResult.total} basePath="/admin/enquiries" searchParams={searchParams} />
        </>
      ) : null}

      {tab === "corporate" && corporateResult ? (
        <>
          <section aria-label="Corporate enquiry results" className="rounded-card border border-surface-border bg-white">
            {corporateResult.items.length === 0 ? (
              <p role="status" className="p-6 text-center text-sm text-slate-500">No corporate enquiries found.</p>
            ) : (
              corporateResult.items.map((e) => <CorporateEnquiryRow key={e.id} enquiry={e} />)
            )}
          </section>
          <Pagination page={corporateResult.page} pageSize={corporateResult.pageSize} total={corporateResult.total} basePath="/admin/enquiries" searchParams={searchParams} />
        </>
      ) : null}
    </div>
  );
}
