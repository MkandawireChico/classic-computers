import Link from "next/link";
import { RepairBookingForm } from "@/components/storefront/repair-booking-form";

export default function AccountNewRepairPage() {
  return (
    <div className="space-y-6">
      <header className="rounded-[1.6rem] border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,55,120,0.06)] sm:p-8">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer services</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Request a repair</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Tell our technicians about your device and the issue. Your request will be linked to your signed-in customer account.</p>
        <Link href="/account/repairs" className="mt-4 inline-flex min-h-10 items-center text-sm font-bold text-blue-800 hover:underline">← Back to my repairs</Link>
      </header>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-6 border-b border-slate-100 pb-5"><h2 className="text-lg font-extrabold text-slate-950">Device and fault details</h2><p className="mt-1 text-sm text-slate-500">Complete the form. Our team will review your request and follow up.</p></div>
        <RepairBookingForm isAuthenticated />
      </section>
      <aside className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm leading-6 text-slate-600"><strong className="text-slate-900">Before you submit:</strong> Back up important files where possible. Do not enter account passwords in the form. A request does not confirm a diagnosis, price or completion date.</aside>
    </div>
  );
}
