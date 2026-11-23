import Link from "next/link";
import { notFound } from "next/navigation";
import { getMyRepairById } from "@/lib/data/account-repairs";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";
import { getMyReviewStatuses } from "@/lib/data/customer-reviews";
import { CustomerReviewAction } from "@/components/storefront/customer-review-action";
import { getRepairStatusDetails } from "@/lib/repairs/status";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-MW", {
    timeZone: "Africa/Blantyre",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default async function AccountRepairDetailPage({ params }: { params: { id: string } }) {
  const repair = await getMyRepairById(params.id);
  if (!repair) notFound();
  const reviewStatuses = await getMyReviewStatuses({ repairIds: [repair.id] });
  const status = getRepairStatusDetails(repair.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-5 rounded-2xl border border-surface-border bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.045)] sm:p-6">
        <div>
          <Link href="/account/repairs" className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-brand-700 hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2">
            ← Back to repairs
          </Link>
          <h1 className="mt-2 break-all text-2xl font-extrabold text-navy-950">{repair.ticket_number}</h1>
          <p className="mt-1 text-sm text-navy-700">Submitted {formatDate(repair.created_at)}</p>
          <CustomerReviewAction
            type="repair"
            transactionId={repair.id}
            eligible={repair.status === "completed"}
            review={reviewStatuses.repairs[repair.id]}
            label="repair"
          />
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2 sm:items-end">
          <Badge variant={status.variant} className="px-3 py-1.5 text-sm">
            {status.label}
          </Badge>
          <p className="max-w-xs text-right text-xs leading-5 text-slate-500">{status.description}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm sm:p-6">
            <h2 id="repair-device-information-heading" className="text-sm font-bold uppercase tracking-wider text-slate-500">Device information</h2>
            <dl aria-labelledby="repair-device-information-heading" className="mt-4 space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <dt className="text-sm text-navy-700">Device type</dt>
                <dd className="break-words text-sm font-semibold text-navy-950 sm:text-right">{repair.device_type}</dd>
              </div>
              {repair.brand && (
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <dt className="text-sm text-navy-700">Brand</dt>
                  <dd className="break-words text-sm font-semibold text-navy-950 sm:text-right">{repair.brand}</dd>
                </div>
              )}
              {repair.model && (
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <dt className="text-sm text-navy-700">Model</dt>
                  <dd className="break-words text-sm font-semibold text-navy-950 sm:text-right">{repair.model}</dd>
                </div>
              )}
              {repair.serial_number && (
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <dt className="text-sm text-navy-700">Serial number</dt>
                  <dd className="break-all text-sm font-semibold text-navy-950 sm:text-right">{repair.serial_number}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-sm">
            <h2 id="repair-problem-description-heading" className="text-sm font-bold uppercase tracking-wider text-slate-500">Problem description</h2>
            <p className="mt-4 whitespace-pre-wrap break-words text-sm text-navy-700">{repair.problem_description}</p>
            {repair.accessories_received && (
              <div className="mt-4 pt-4 border-t border-surface-border">
                <p className="break-words text-xs text-navy-700">Accessories included: {repair.accessories_received}</p>
              </div>
            )}
          </div>

          {repair.quote_amount !== null ? (
            <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-sm">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Quote</h2>
              <div className="mt-4">
                <p className="text-2xl font-extrabold text-navy-950">{formatMoney(repair.quote_amount)}</p>
                <p className="mt-2 text-sm text-navy-700">
                  {repair.quote_approved_at ? "Approved" : "Awaiting your response"}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl border border-surface-border bg-white p-6 shadow-sm">
          <h2 id="repair-updates-heading" className="text-sm font-bold uppercase tracking-wider text-slate-500">Repair updates</h2>
          {repair.updates.length > 0 ? (
            <ol aria-label="Repair progress updates" className="mt-4 space-y-4 border-l-2 border-surface-border pl-4">
              {repair.updates.map((u, i) => (
                <li key={i} className="relative">
                  <div className="absolute -left-[21px] top-1 h-3 w-3 rounded-full bg-brand-600 border-2 border-white" />
                  <p className="text-sm text-navy-950">{u.note}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(u.created_at)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <div role="status" className="mt-4 text-center">
              <p className="whitespace-pre-wrap break-words text-sm text-navy-700">No updates have been posted yet. Our team will add updates as your repair progresses.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
