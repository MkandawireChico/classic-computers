import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { getAdminRepairById, listTechnicians, listRepairStockOptions } from "@/lib/data/admin/repairs";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { RepairDetailControls } from "@/components/admin/repair-detail-controls";
import { AdminDetailHeader } from "@/components/admin/admin-detail-header";
import { RepairQuotationBuilder } from "@/components/admin/repair-quotation-builder";

export default async function AdminRepairDetailPage({ params }: { params: { id: string } }) {
  await requirePermission("repairs.read");

  const [repair, technicians, stockOptions] = await Promise.all([
    getAdminRepairById(params.id),
    listTechnicians(),
    listRepairStockOptions(),
  ]);
  if (!repair) notFound();

  return (
    <div className="space-y-6">
      <AdminDetailHeader
        eyebrow="Operations · Service desk"
        title={repair.ticket_number}
        description={`${repair.device_type}${repair.brand ? " · " + repair.brand : ""}${repair.model ? " " + repair.model : ""}. Booked ${new Date(repair.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}.`}
        backHref="/admin/repairs"
        backLabel="Back to repairs"
      />

      <section aria-label="Repair record and customer details" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Device &amp; problem</CardTitle>
          </CardHeader>
          <div className="space-y-2 break-words text-sm text-slate-600">
            <p>
              <span className="font-medium text-navy-950">Device:</span> {repair.device_type}
              {repair.brand ? ` · ${repair.brand}` : ""} {repair.model ?? ""}
            </p>
            {repair.serial_number ? (
              <p>
                <span className="font-medium text-navy-950">Serial:</span> {repair.serial_number}
              </p>
            ) : null}
            <p>
              <span className="font-medium text-navy-950">Problem:</span> <span className="whitespace-pre-wrap break-words">{repair.problem_description}</span>
            </p>
            {repair.accessories_received ? (
              <p>
                <span className="font-medium text-navy-950">Accessories:</span> <span className="whitespace-pre-wrap break-words">{repair.accessories_received}</span>
              </p>
            ) : null}
          </div>

          <div className="mt-6">
            <RepairDetailControls repair={repair} technicians={technicians} stockOptions={stockOptions} />
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Customer</CardTitle>
          </CardHeader>
          <p className="break-words font-semibold text-slate-950">{repair.customer_name ?? repair.guest_name ?? "Customer details unavailable"}</p>
          {repair.guest_phone ? <a href={`tel:${repair.guest_phone}`} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold text-brand-700 transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{repair.guest_phone}</a> : <p className="mt-1 text-xs text-slate-500">No phone number recorded.</p>}
          {repair.guest_email ? <a href={`mailto:${repair.guest_email}`} className="mt-2 inline-flex min-h-11 max-w-full items-center break-all text-sm font-medium text-brand-700 transition hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{repair.guest_email}</a> : null}
          {!repair.customer_id ? <p className="mt-2 text-xs text-slate-500">Guest booking</p> : <p className="mt-2 text-xs text-slate-500">Registered customer</p>}
        </Card>
      </section>
      <RepairQuotationBuilder ticketId={repair.id} />
    </div>
  );
}
