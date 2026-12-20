import { AccountPageHeader } from "@/components/storefront/account-page-header";
import Link from "next/link";
import { getMyEnquiries } from "@/lib/data/account-enquiries";
import { Badge } from "@/components/ui/badge";

export default async function AccountEnquiriesPage() {
  const enquiries = await getMyEnquiries();

  return (
    <div className="space-y-6">
            <AccountPageHeader eyebrow="Support · Your requests" title="My enquiries" description="Follow up on the questions and quote requests you have sent us." action={<Link href="/account/support" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">New enquiry <span aria-hidden="true" className="ml-2">↗</span></Link>} />

      {enquiries.length === 0 ? (
        <div role="status" className="rounded-2xl border border-dashed border-slate-200 bg-white p-7 text-center shadow-sm sm:p-10">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-4 text-slate-300">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
          </svg>
          <h3 className="text-lg font-bold text-slate-950">No enquiries yet</h3>
          <p className="mt-2 text-sm leading-6 text-slate-700">Your quote requests and questions will be listed here.</p>
          <Link
            href="/account/support"
            className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
            </svg>
            Contact customer care
          </Link>
        </div>
      ) : (
        <div aria-label="Your submitted enquiries" className="space-y-3">
          {enquiries.map((e) => (
            <article key={e.id} aria-labelledby={`enquiry-${e.id}-topic`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
              <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 id={`enquiry-${e.id}-topic`} className="break-words text-base font-bold capitalize text-slate-950">{e.topic}</h3>
                    <Badge variant="neutral" className="max-w-full break-words text-xs">
                      {e.status}
                    </Badge>
                  </div>
                  <p className="mt-2 break-words text-sm text-slate-700 line-clamp-2">{e.message}</p>
                  <p className="mt-3 break-words text-xs text-slate-500">
                    Reference {e.id.slice(0, 8)} · <time dateTime={e.created_at}>{new Date(e.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", year: "numeric", month: "long", day: "numeric" })}</time>
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}