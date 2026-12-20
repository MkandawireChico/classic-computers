import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { getMyStudentVerification } from "@/lib/data/account-student";
import { getAccountDashboardSummary } from "@/lib/data/account-dashboard";
import { formatMoney } from "@/lib/format/money";

function ActionIcon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    catalog: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
    repair: "m14 6 4-4a5 5 0 0 1-6 7l-8 8a2 2 0 1 0 3 3l8-8a5 5 0 0 0 7-6l-4 4-4-4Z",
    rental: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
    quotation: "M7 3h7l5 5v13H7zM14 3v6h5M10 13h6m-6 4h6",
    invoice: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h4",
    support: "M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-4-.9L3 20l1.4-4.1A8 8 0 1 1 20 11.5Z",
    enquiry: "M4 4h16v13H8l-4 3V4Zm4 5h8m-8 4h5",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d={paths[name] ?? paths.catalog} /></svg>;
}

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning", confirmed: "info", processing: "info",
  ready_for_pickup: "info", out_for_delivery: "info",
  completed: "success", cancelled: "danger", refunded: "neutral",
};

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">{eyebrow}</p><h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{description}</p></div>;
}

export default async function AccountOverviewPage() {
  const [summary, studentVerification] = await Promise.all([getAccountDashboardSummary(), getMyStudentVerification()]);
  const studentStatus = studentVerification?.status ?? summary.studentStatus ?? "none";
  const metrics = [
    { label: "Orders", value: summary.totalOrderCount, detail: "Purchases and delivery", href: "/account/orders", icon: "bag" },
    { label: "Repairs", value: summary.activeRepairCount, detail: "Open service tickets", href: "/account/repairs", icon: "tool" },
    { label: "Rentals", value: summary.activeRentalCount, detail: "Current bookings", href: "/account/rentals", icon: "calendar" },
  ].filter((item) => item.value !== null);

  const actions = [
    { href: "/account/catalog", label: "Browse products", detail: "Explore computers and accessories", icon: "catalog" },
    { href: "/account/repairs/new", label: "Request a repair", detail: "Submit a device service request", icon: "repair" },
    { href: "/account/rentals/browse", label: "Browse rentals", detail: "Explore equipment and request dates", icon: "rental" },
    { href: "/account/quotations", label: "My quotations", detail: "Review prices and proposals", icon: "quotation" },
    { href: "/account/invoices", label: "My invoices", detail: "Access billing documents", icon: "invoice" },
    { href: "/account/support", label: "Contact customer care", detail: "Send a message and get help", icon: "support" },
    { href: "/account/enquiries", label: "My enquiries", detail: "Follow up on requests", icon: "enquiry" },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-blue-100 bg-white p-6 shadow-[0_18px_55px_rgba(15,55,120,0.07)] sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-100/80 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-28 h-64 w-64 rounded-full border-[34px] border-blue-50" />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800"><span className="h-1.5 w-1.5 rounded-full bg-blue-600" /> Customer workspace</div>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-[-0.045em] text-slate-950 sm:text-4xl lg:text-[2.8rem]">{summary.displayName ? `Welcome back, ${summary.displayName}` : "Your account, in one place."}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">Manage purchases, service requests, equipment rentals and documents from one secure customer workspace.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/account/catalog" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(29,78,216,0.2)] transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">Explore products <span className="ml-2" aria-hidden="true">→</span></Link>
            <Link href="/account/profile" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">Manage profile</Link>
          </div>
        </div>
      </section>

      {metrics.length > 0 ? <section aria-label="Account activity summary" className="grid gap-3 sm:grid-cols-3">
        {metrics.map((metric) => <Link key={metric.label} href={metric.href} className="group flex min-h-[116px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
          <span><span className="block text-sm font-bold text-slate-800">{metric.label}</span><span className="mt-1 block text-xs text-slate-500">{metric.detail}</span></span>
          <span className="text-3xl font-extrabold tabular-nums tracking-tight text-blue-800 group-hover:text-blue-600">{metric.value}</span>
        </Link>)}
      </section> : null}

      <section>
        <SectionHeading eyebrow="Your workspace" title="What would you like to do?" description="Go straight to the service or account area you need." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {actions.map((action) => <Link key={action.href} href={action.href} className="group flex min-h-[116px] items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)] transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-800 transition-colors group-hover:bg-blue-700 group-hover:text-white"><ActionIcon name={action.icon} /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-extrabold text-slate-900">{action.label}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{action.detail}</span><span className="mt-3 inline-flex text-xs font-bold text-blue-800">Open section <span className="ml-1 transition-transform group-hover:translate-x-1">→</span></span></span>
          </Link>)}
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Latest updates" title="Recent activity" description="A quick view of your latest orders, repairs, rentals and enquiries." />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-slate-900">Recent orders</h3><Link href="/account/orders" className="text-xs font-bold text-blue-800 hover:underline">View all</Link></div>
            {summary.recentOrders.length ? <div className="mt-4 divide-y divide-slate-100">{summary.recentOrders.slice(0,3).map((order) => <Link key={order.id} href={`/account/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span className="min-w-0"><span className="block break-all text-sm font-bold text-slate-800">{order.order_number}</span><span className="mt-1 block text-xs text-slate-500">{new Date(order.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short", year: "numeric" })} · {formatMoney(order.total)}</span></span><Badge variant={STATUS_VARIANT[order.order_status] ?? "neutral"}>{order.order_status.replace(/_/g," ")}</Badge></Link>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">Your order history will appear here when you place an order.</p>}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-slate-900">Repair requests</h3><Link href="/account/repairs" className="text-xs font-bold text-blue-800 hover:underline">View all</Link></div>
            {summary.activeRepairs.length ? <div className="mt-4 divide-y divide-slate-100">{summary.activeRepairs.slice(0,3).map((repair) => <Link key={repair.id} href={`/account/repairs/${repair.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span><span className="block text-sm font-bold text-slate-800">{repair.ticket_number}</span><span className="mt-1 block text-xs text-slate-500">{repair.device_type} · {new Date(repair.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short" })}</span></span><Badge variant="info">{repair.status.replace(/_/g," ")}</Badge></Link>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">No active repair requests. Start a repair request from your workspace.</p>}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-slate-900">Equipment rentals</h3><Link href="/account/rentals" className="text-xs font-bold text-blue-800 hover:underline">View all</Link></div>
            {summary.activeRentals.length ? <div className="mt-4 divide-y divide-slate-100">{summary.activeRentals.slice(0,3).map((rental) => <Link key={rental.id} href={`/account/rentals/${rental.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span><span className="block text-sm font-bold text-slate-800">{rental.product_name ?? "Equipment rental"}</span><span className="mt-1 block text-xs text-slate-500">{rental.start_date} to {rental.end_date} · Qty {rental.quantity}</span></span><Badge variant="info">{rental.status.replace(/_/g," ")}</Badge></Link>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">Your active rental bookings will appear here.</p>}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold text-slate-900">Recent enquiries</h3><Link href="/account/enquiries" className="text-xs font-bold text-blue-800 hover:underline">View all</Link></div>
            {summary.recentEnquiries.length ? <div className="mt-4 divide-y divide-slate-100">{summary.recentEnquiries.slice(0,3).map((enquiry) => <Link key={enquiry.id} href="/account/enquiries" className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span><span className="block text-sm font-bold capitalize text-slate-800">{enquiry.topic}</span><span className="mt-1 block text-xs text-slate-500">{new Date(enquiry.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short", year: "numeric" })}</span></span><Badge variant="neutral">{enquiry.status.replace(/_/g," ")}</Badge></Link>)}</div> : <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">Your messages and quotation requests will appear here.</p>}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center rounded-2xl border border-blue-100 bg-blue-50/70 p-5 sm:p-6">
        <div><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800">Customer benefits</p><h2 className="mt-1 text-lg font-extrabold text-slate-950">Student verification and referral benefits</h2><p className="mt-1 text-sm text-slate-600">Keep your student status and referral details up to date.</p><p className="mt-3 text-xs font-semibold text-slate-600">Student status: <span className="capitalize text-blue-800">{studentStatus.replace(/_/g," ")}</span></p></div>
        <div className="flex flex-wrap gap-2"><Link href="/account/student-verification" className="inline-flex min-h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800">Student verification</Link><Link href="/account/referrals" className="inline-flex min-h-10 items-center rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-800 hover:bg-blue-100">Referral details</Link></div>
      </section>

      {(summary.unreadNotificationCount ?? 0) > 0 || studentVerification?.status === "pending" ? <section aria-label="Account alerts" className="space-y-2">
        {studentVerification?.status === "pending" ? <Link href="/account/student-verification" className="block rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"><strong>Student verification pending.</strong> Your application is awaiting review.</Link> : null}
        {summary.unreadNotificationCount !== null && summary.unreadNotificationCount > 0 ? <Link href="/account/notifications" className="block rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950"><strong>{summary.unreadNotificationCount} unread notification{summary.unreadNotificationCount === 1 ? "" : "s"}.</strong> Review your latest account updates.</Link> : null}
      </section> : null}
    </div>
  );
}
