import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getAdminRepairOverview, getAdminRepairTechnicianPerformance, listAdminRepairs } from "@/lib/data/admin/repairs";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/storefront/pagination";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  checked_in: "warning",
  diagnosing: "info",
  quoted: "info",
  awaiting_approval: "warning",
  in_progress: "info",
  ready_for_pickup: "info",
  completed: "success",
  cancelled: "danger",
};

export default async function AdminRepairsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  await requirePermission("repairs.read");

  const status = typeof searchParams.status === "string" ? searchParams.status : undefined;
  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const technicianId = typeof searchParams.technician === "string" ? searchParams.technician : undefined;
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;

  const [result, overview, technicianPerformance] = await Promise.all([
    listAdminRepairs({ status, query, technicianId, page, pageSize: 25 }),
    getAdminRepairOverview(),
    getAdminRepairTechnicianPerformance(),
  ]);

  return (
    <div>
      <AdminPageHeader eyebrow="Operations · Service desk" title="Repairs" description="Track incoming devices, diagnosis, approvals and completed work." />

      <section aria-label="Repair operations overview" className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Active repairs", value: overview.active, detail: "Not completed or cancelled", tone: "text-navy-950" },
          { label: "Awaiting approval", value: overview.awaitingApproval, detail: "Customer decision pending", tone: "text-amber-700" },
          { label: "Ready for pickup", value: overview.readyForPickup, detail: "Customer collection due", tone: "text-blue-700" },
          { label: "Unassigned", value: overview.unassigned, detail: "Active tickets without a technician", tone: "text-rose-700" },
          { label: "Older than 7 days", value: overview.agedOver7Days, detail: "Active tickets by booking date", tone: "text-amber-700" },
          { label: "Older than 14 days", value: overview.agedOver14Days, detail: "Priority ageing queue", tone: "text-rose-700" },
          { label: "Completed in 30 days", value: overview.completedLast30Days, detail: "Recorded completions", tone: "text-emerald-700" },
          { label: "Average turnaround", value: overview.averageTurnaroundDays === null ? "—" : overview.averageTurnaroundDays + "d", detail: "From booking to completion · last 30 days", tone: "text-navy-950" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{metric.label}</p>
            <p className={"mt-2 text-2xl font-bold tabular-nums " + metric.tone}>{typeof metric.value === "number" ? metric.value.toLocaleString("en-MW") : metric.value}</p>
            <p className="mt-1 text-xs text-slate-500">{metric.detail}</p>
          </div>
        ))}
      </section>

      <section aria-label="Technician performance" className="mb-5 overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
        <div className="border-b border-surface-border px-4 py-4 sm:px-5">
          <h2 className="font-semibold text-navy-950">Technician workload</h2>
          <p className="mt-1 text-xs text-slate-500">Current active assignments, repairs completed in the last 30 days, and work hours logged in the last 30 days.</p>
        </div>
        {technicianPerformance.length === 0 ? (
          <p role="status" className="p-5 text-sm text-slate-500">No technician accounts are assigned the technician role.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {technicianPerformance.map((technician) => (
                <div key={technician.id} className="rounded-xl border border-surface-border bg-surface-muted p-4">
                  <p className="font-semibold text-navy-900">{technician.name ?? "Technician"}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-xl font-bold tabular-nums text-navy-950">{technician.activeTickets}</p>
                      <p className="text-[11px] text-slate-500">Active</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold tabular-nums text-emerald-700">{technician.completedLast30Days}</p>
                      <p className="text-[11px] text-slate-500">Completed</p>
                    </div>
                    <div>
                      <p className="text-xl font-bold tabular-nums text-blue-700">{(technician.loggedMinutesLast30Days / 60).toFixed(1)}h</p>
                      <p className="text-[11px] text-slate-500">Logged</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border-t border-surface-border">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Technician</th>
                    <th className="px-4 py-3 text-right font-semibold">Active tickets</th>
                    <th className="px-4 py-3 text-right font-semibold">Completed · 30d</th>
                    <th className="px-4 py-3 text-right font-semibold">Logged hours · 30d</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {technicianPerformance.map((technician) => (
                    <tr key={technician.id}>
                      <td className="px-4 py-3 font-medium text-navy-800">{technician.name ?? "Technician"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{technician.activeTickets}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{technician.completedLast30Days}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{(technician.loggedMinutesLast30Days / 60).toFixed(1)}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <form aria-label="Filter repair tickets" className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-surface-border bg-white p-3 shadow-sm sm:p-4" method="get">
        <input type="search" name="q" maxLength={100} defaultValue={query} aria-label="Search by repair ticket number" placeholder="Ticket number…" className="min-h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition-colors hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2" />
        <select id="repair-status-filter" name="status" defaultValue={status ?? ""} aria-label="Filter repairs by status" className="h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30">
          <option value="">All statuses</option>
          {["checked_in", "diagnosing", "quoted", "awaiting_approval", "in_progress", "ready_for_pickup", "completed", "cancelled"].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <select id="repair-technician-filter" name="technician" defaultValue={technicianId ?? ""} aria-label="Filter repairs by assigned technician" className="h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30">
          <option value="">All technicians</option>
          <option value="unassigned">Unassigned</option>
          {technicianPerformance.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.name ?? "Technician"}
            </option>
          ))}
        </select>
        <button type="submit" className="min-h-10 rounded-card border border-surface-border bg-white px-4 text-sm font-semibold text-navy-900 outline-none transition-colors hover:border-slate-300 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Filter
        </button>
      </form>

      <div aria-label="Repair ticket results" className="space-y-3 md:hidden">
        {result.items.length === 0 ? (
          <div role="status" className="rounded-2xl border border-surface-border bg-white p-6 text-center text-sm text-slate-500">No repairs found.</div>
        ) : result.items.map((r) => (
          <Link key={r.id} href={`/admin/repairs/${r.id}`} className="block rounded-2xl border border-surface-border bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{r.ticket_number}</p>
                <p className="mt-1 break-words font-semibold text-navy-950">{r.device_type}</p>
                <p className="mt-1 break-words text-sm text-slate-600">{r.customer_name ?? r.guest_name ?? "Customer not recorded"}</p>
                <p className="mt-1 text-xs text-slate-500">{r.technician_name ? `Assigned: ${r.technician_name}` : "Unassigned"}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">{Math.max(0, Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000))} days since booking</p>
              </div>
              <Badge variant={STATUS_VARIANT[r.status] ?? "neutral"} className="max-w-full shrink-0 whitespace-normal break-words">{r.status.replace(/_/g, " ")}</Badge>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3 text-xs text-slate-500">
              <span>Booked {new Date(r.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}</span>
              <span className="font-semibold text-brand-700">Open ticket →</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border border-surface-border bg-white shadow-sm md:block">
        <table aria-label="Repair ticket results" className="w-full min-w-[600px] text-sm">
          <thead className="bg-surface-muted text-left text-xs uppercase text-slate-500">
            <tr>
              <th scope="col" className="p-3">Ticket</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Device</th>
              <th className="p-3">Technician</th>
              <th className="p-3">Status</th>
              <th className="p-3">Booked</th>
              <th className="p-3">Age</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {result.items.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  No repairs found.
                </td>
              </tr>
            ) : (
              result.items.map((r) => (
                <tr key={r.id} className="hover:bg-surface-muted">
                  <td className="p-3">
                    <Link href={`/admin/repairs/${r.id}`} className="font-medium text-brand-600 hover:underline">
                      {r.ticket_number}
                    </Link>
                  </td>
                  <td className="p-3 text-slate-700">{r.customer_name ?? r.guest_name ?? "—"}</td>
                  <td className="p-3 text-slate-600">{r.device_type}</td>
                  <td className="p-3 text-slate-600">{r.technician_name ?? <span className="font-medium text-amber-700">Unassigned</span>}</td>
                  <td className="p-3">
                    <Badge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{r.status.replace(/_/g, " ")}</Badge>
                  </td>
                  <td className="p-3 text-slate-500">
                    {new Date(r.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre" })}
                  </td>
                  <td className="p-3">
                    <span className={Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000) >= 14 ? "font-semibold text-rose-700" : Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000) >= 7 ? "font-semibold text-amber-700" : "text-slate-600"}>
                      {Math.max(0, Math.floor((Date.now() - new Date(r.created_at).getTime()) / 86400000))}d
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={result.page} pageSize={result.pageSize} total={result.total} basePath="/admin/repairs" searchParams={searchParams} />
    </div>
  );
}
