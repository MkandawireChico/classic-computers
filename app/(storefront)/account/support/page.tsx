import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { getBusinessInfo, getHours } from "@/lib/data/site-settings";
import { GeneralEnquiryForm } from "@/components/storefront/general-enquiry-form";

export default async function AccountSupportPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const supabase = createClient();
  const [{ data: profile }, business, hours] = await Promise.all([
    (supabase.from("profiles") as any).select("full_name").eq("id", user.id).maybeSingle(),
    getBusinessInfo(),
    getHours(),
  ]);
  const displayName = profile?.full_name ?? "";
  const phone = business?.phone ?? null;
  const email = business?.email ?? null;

  return (
    <div className="space-y-7">
      <header className="rounded-[1.6rem] border border-blue-100 bg-white p-6 shadow-[0_14px_40px_rgba(15,55,120,0.06)] sm:p-8">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Customer care</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">How can we help?</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Send a message to the Classic Computers team. Your enquiry will be connected to your customer account so you can find the reference under My Enquiries.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/account/enquiries" className="inline-flex min-h-10 items-center rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-blue-800 hover:bg-blue-100">View my enquiries</Link>
          <Link href="/account/notifications" className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:border-blue-200 hover:text-blue-800">Account notifications</Link>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 border-b border-slate-100 pb-5"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-700">Send a message</p><h2 className="mt-1 text-xl font-extrabold text-slate-950">Customer support request</h2><p className="mt-1 text-sm leading-6 text-slate-500">Choose a topic and describe what you need. Your saved account name and email are filled in as a starting point.</p></div>
          <GeneralEnquiryForm isAuthenticated defaultName={displayName} defaultEmail={user?.email ?? ""} />
        </section>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-700">Direct contact</p>
            <h2 className="mt-1 text-lg font-extrabold text-slate-950">Talk to our team</h2>
            <div className="mt-4 space-y-3">
              {phone ? <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-3 text-sm font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-800"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-800">☎</span>{phone}</a> : null}
              {email ? <a href={`mailto:${email}`} className="flex min-h-12 items-center gap-3 rounded-xl bg-slate-50 px-3 text-sm font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-800"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-800">✉</span><span className="break-all">{email}</span></a> : null}
              {business?.address ? <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Visit us</p><p className="mt-1 text-sm leading-6 text-slate-700">{business.address}</p></div> : null}
              {hours?.enabled && hours.schedule ? <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3"><p className="text-xs font-bold uppercase tracking-wide text-blue-800">Business hours</p><p className="mt-1 text-sm leading-6 text-slate-700">{hours.schedule}</p></div> : null}
            </div>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5"><h3 className="font-extrabold text-slate-950">Need a specific service?</h3><div className="mt-3 space-y-2 text-sm font-bold"><Link href="/account/repairs/new" className="block rounded-lg bg-white px-3 py-3 text-blue-800 hover:bg-blue-100">Request a device repair →</Link><Link href="/account/rentals/browse" className="block rounded-lg bg-white px-3 py-3 text-blue-800 hover:bg-blue-100">Browse equipment rentals →</Link><Link href="/account/catalog" className="block rounded-lg bg-white px-3 py-3 text-blue-800 hover:bg-blue-100">Browse products →</Link></div></div>
        </aside>
      </div>
    </div>
  );
}
