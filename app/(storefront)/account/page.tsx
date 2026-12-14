import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { getMyStudentVerification } from "@/lib/data/account-student";
import { getAccountDashboardSummary } from "@/lib/data/account-dashboard";
import { formatMoney } from "@/lib/format/money";
import { ProductGrid } from "@/components/product/product-grid";
import { getFeaturedProducts } from "@/lib/data/products";
import { getActivePromotions } from "@/lib/data/site-media";
import { getPublicStorageUrl } from "@/lib/storage";

const STATUS_VARIANT: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  confirmed: "info",
  processing: "info",
  ready_for_pickup: "info",
  out_for_delivery: "info",
  completed: "success",
  cancelled: "danger",
  refunded: "neutral",
};

export default async function AccountOverviewPage() {
  const [summary, studentVerification, featuredProducts, promotions] = await Promise.all([
    getAccountDashboardSummary(),
    getMyStudentVerification(),
    getFeaturedProducts(4),
    getActivePromotions(),
  ]);

  const metrics = [
    { label: "Orders", value: summary.totalOrderCount, href: "/account/orders", detail: "All purchases" },
    { label: "Active repairs", value: summary.activeRepairCount, href: "/account/repairs", detail: "Being serviced" },
    { label: "Active rentals", value: summary.activeRentalCount, href: "/account/rentals", detail: "Current bookings" },
  ].filter((metric) => metric.value !== null);
  const studentStatus = studentVerification?.status ?? summary.studentStatus ?? "none";

  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-[1.75rem] border border-blue-700 bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-6 text-white shadow-[0_22px_55px_rgba(29,78,216,0.22)] sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[36px] border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-24 h-56 w-56 rounded-full bg-cyan-300/15 blur-3xl" />
        <div className="relative">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-100">Customer dashboard</p>
        <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.04em] text-white sm:text-4xl">
          {summary.displayName ? `Welcome back, ${summary.displayName}` : "Your account overview"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
          Your Classic Computers account, all in one place. Manage purchases and services, explore student benefits and stay updated.
        </p>
        <Link href="/account/profile" className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-white/20 bg-white px-5 text-sm font-extrabold text-blue-800 shadow-sm transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          Manage your profile
        </Link>
        </div>
      </header>

      {metrics.length > 0 ? (
        <section aria-label="Account summary" className="grid gap-3 sm:grid-cols-3">
          {metrics.map((metric) => (
            <Link key={metric.label} href={metric.href} className="group flex min-h-[112px] items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white px-4 py-4 shadow-[0_3px_14px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:p-5">
              <span>
                <span className="block text-sm font-semibold text-slate-700">{metric.label}</span>
                <span className="mt-1 block text-xs text-slate-500">{metric.detail}</span>
              </span>
              <span className="text-3xl font-extrabold tracking-tight tabular-nums text-navy-950 group-hover:text-blue-900">{metric.value}</span>
            </Link>
          ))}
        </section>
      ) : null}


      {/* Dashboard Cards */}
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-950">Recent activity</h2>
        <p className="mt-1 text-sm text-slate-600">Your latest purchases, repairs, rentals and customer requests.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {/* Recent Orders */}
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_8px_24px_rgba(29,78,216,0.045)]">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Recent Orders</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </div>
          {summary.recentOrders.length === 0 ? (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-slate-300">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <p className="text-sm font-medium text-slate-600">No orders yet</p>
              <p className="mt-1 text-xs text-slate-400">Your order history will appear here</p>
              <Link
                href="/shop"
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Browse Shop
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={`/account/orders/${o.id}`}
                  className="flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-sm transition-colors hover:border-blue-200 hover:bg-blue-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="break-all font-semibold text-navy-950">{o.order_number}</p>
                    <p className="mt-1 text-xs text-slate-600">{formatMoney(o.total)} · {new Date(o.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short", year: "numeric" })}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    <Badge variant={STATUS_VARIANT[o.order_status] ?? "neutral"} className="text-xs">{o.order_status.replace(/_/g, " ")}</Badge>
                    <Badge variant={o.payment_status === "paid" ? "success" : o.payment_status === "refunded" || o.payment_status === "partially_refunded" ? "neutral" : "warning"} className="text-xs">Payment {o.payment_status.replace(/_/g, " ")}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
          <Link href="/account/orders" className="mt-4 inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 transition-colors hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            View all orders
          </Link>
        </div>

        {/* Active Repairs */}
        <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Active Repairs</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
          </div>
          {summary.activeRepairs.length === 0 ? (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-slate-300">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
              <p className="text-sm font-medium text-slate-600">No active repairs</p>
              <p className="mt-1 text-xs text-slate-400">Track your repair requests here</p>
              <Link
                href="/repairs/book"
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Book a Repair
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.activeRepairs.map((r) => (
                <Link
                  key={r.id}
                  href={`/account/repairs/${r.id}`}
                  className="flex min-h-16 flex-col items-start justify-between gap-3 rounded-xl border border-surface-border bg-surface-muted p-3 text-sm transition-colors hover:border-blue-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="break-all font-semibold text-navy-950">{r.ticket_number}</p>
                    <p className="mt-1 text-xs text-slate-600">{r.device_type} · {new Date(r.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short" })}</p>
                  </div>
                  <Badge variant="info" className="shrink-0 text-xs">{r.status.replace(/_/g, " ")}</Badge>
                </Link>
              ))}
            </div>
          )}
          <Link href="/account/repairs" className="mt-4 inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 transition-colors hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            View all repairs
          </Link>
        </div>

        {/* Active Rentals */}
        <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Active Rentals</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
          </div>
          {summary.activeRentals.length === 0 ? (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-slate-300">
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
              </svg>
              <p className="text-sm font-medium text-slate-600">No active rentals</p>
              <p className="mt-1 text-xs text-slate-400">Rent equipment for your needs</p>
              <Link
                href="/rentals"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
              >
                Browse Rentals
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.activeRentals.map((r) => (
                <Link
                  key={r.id}
                  href={`/account/rentals/${r.id}`}
                  className="flex items-center justify-between rounded-xl border border-surface-border bg-surface-muted p-3 text-sm transition-colors hover:bg-blue-50 hover:border-blue-200"
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-navy-950">{r.product_name ?? "Rental"}</p>
                    <p className="mt-1 text-xs text-slate-600">{r.start_date} to {r.end_date} · Qty {r.quantity}</p>
                  </div>
                  <Badge variant="info" className="shrink-0 text-xs">{r.status.replace(/_/g, " ")}</Badge>
                </Link>
              ))}
            </div>
          )}
          <Link href="/account/rentals" className="mt-4 inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 transition-colors hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            View all rentals
          </Link>
        </div>

        {/* Student & Referrals */}
        <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Student & Referrals</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-muted p-3">
              <span className="text-sm font-medium text-slate-600">Student status</span>
              <Badge variant={studentStatus === "approved" ? "success" : studentStatus === "pending" ? "warning" : studentStatus === "rejected" ? "danger" : "neutral"} className="text-xs">
                {studentStatus.replace(/_/g, " ")}
              </Badge>
            </div>
            {summary.referralCode ? (
              <div className="rounded-xl bg-blue-50 p-3">
                <p className="text-xs font-semibold uppercase text-blue-600">Your referral code</p>
                <p className="mt-1 font-mono text-lg font-bold text-blue-900">{summary.referralCode}</p>
                <p className="mt-1 text-xs text-blue-600">Share your code with friends</p>
              </div>
            ) : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/account/student-verification"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Verify Student
            </Link>
            <Link
              href="/account/referrals"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200"
            >
              Referrals
            </Link>
          </div>
        </div>

        {/* Recent Enquiries */}
        <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Recent Enquiries</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
            </svg>
          </div>
          {summary.recentEnquiries.length === 0 ? (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-slate-300">
                <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
              </svg>
              <p className="text-sm font-medium text-slate-600">No enquiries yet</p>
              <p className="mt-1 text-xs text-slate-400">Request quotes and ask questions</p>
              <Link
                href="/contact"
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
              >
                Contact Us
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.recentEnquiries.map((e) => (
                <Link href="/account/enquiries" key={e.id} className="flex flex-col gap-2 rounded-xl border border-surface-border bg-surface-muted p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0"><span className="block font-semibold capitalize text-navy-950">{e.topic}</span><span className="mt-1 block text-xs text-slate-500">{new Date(e.created_at).toLocaleDateString("en-MW", { timeZone: "Africa/Blantyre", day: "numeric", month: "short", year: "numeric" })}</span></span>
                  <Badge variant="neutral" className="text-xs">
                    {e.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
          <Link href="/account/enquiries" className="mt-4 inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 transition-colors hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            View all enquiries
          </Link>
        </div>

        {/* Notifications */}
        <div className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-navy-950">Notifications</h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
          </div>
          {summary.unreadNotificationCount !== null && summary.unreadNotificationCount > 0 ? (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
              </div>
              <p className="text-sm font-bold text-navy-950">{summary.unreadNotificationCount} unread</p>
              <p className="mt-1 text-xs text-slate-500">notification{summary.unreadNotificationCount === 1 ? "" : "s"}</p>
            </div>
          ) : summary.unreadNotificationCount === null ? (
            <div role="status" className="py-6 text-center">
              <p className="text-sm font-medium text-slate-700">Notification count unavailable</p>
              <p className="mt-1 text-xs text-slate-500">Open notifications to check for recent updates.</p>
            </div>
          ) : (
            <div role="status" className="flex flex-col items-center justify-center py-6 text-center">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-slate-300">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <p className="text-sm font-medium text-slate-600">All caught up</p>
              <p className="mt-1 text-xs text-slate-400">No new notifications</p>
            </div>
          )}
          <Link href="/account/notifications" className="mt-4 inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 transition-colors hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            View notifications
          </Link>
        </div>
      </div>

      {promotions.length > 0 ? (
        <section aria-labelledby="account-offers-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">From Classic Computers</p>
              <h2 id="account-offers-heading" className="mt-1 text-xl font-extrabold tracking-tight text-navy-950">Offers and updates</h2>
              <p className="mt-1 text-sm text-slate-600">Current promotions and announcements from our team.</p>
            </div>
            <Link href="/shop" className="text-sm font-bold text-blue-800 underline decoration-blue-300 underline-offset-4 hover:text-navy-950">Explore the shop</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {promotions.slice(0, 4).map((promotion) => (
              <article key={promotion.id} className="flex min-w-0 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_8px_24px_rgba(29,78,216,0.045)]">
                <div className="relative hidden w-28 shrink-0 bg-slate-100 sm:block">
                  {promotion.media.media_type === "image" ? (
                    <Image src={getPublicStorageUrl("site-media", promotion.media.storage_path)} alt={promotion.media.alt_text || promotion.title} fill sizes="112px" className="object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-semibold text-slate-500">Update</div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <h3 className="font-bold text-navy-950">{promotion.title}</h3>
                  {promotion.description ? <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-600">{promotion.description}</p> : null}
                  {promotion.cta_label && promotion.cta_url?.startsWith("/") ? (
                    <Link href={promotion.cta_url} className="mt-3 inline-flex min-h-9 w-fit items-center text-xs font-bold text-blue-800 underline decoration-blue-300 underline-offset-4">{promotion.cta_label} ↗</Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {featuredProducts.length > 0 ? (
        <section aria-labelledby="account-products-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Shop the catalogue</p>
              <h2 id="account-products-heading" className="mt-1 text-xl font-extrabold tracking-tight text-navy-950">Featured products</h2>
              <p className="mt-1 text-sm text-slate-600">See product details, pricing and availability from your account.</p>
            </div>
            <Link href="/shop" className="inline-flex min-h-10 items-center rounded-xl bg-navy-950 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-800">Browse all products ↗</Link>
          </div>
          <ProductGrid products={featuredProducts} mode="featured" />
        </section>
      ) : null}

      <section aria-labelledby="account-services-heading" className="space-y-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">More from Classic Computers</p>
          <h2 id="account-services-heading" className="mt-1 text-xl font-extrabold tracking-tight text-navy-950">Shop and services</h2>
          <p className="mt-1 text-sm text-slate-600">Start a new request or find the right service from your account.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { href: "/repairs/book", eyebrow: "Technical support", title: "Book a repair", detail: "Request diagnostics, maintenance or a repair for your device.", action: "Start repair request" },
            { href: "/rentals", eyebrow: "Short-term equipment", title: "Rent equipment", detail: "Browse equipment available for temporary business or personal use.", action: "Explore rentals" },
            { href: "/student-deals", eyebrow: "Student benefits", title: "Student offers", detail: "View student offers and manage your verification status.", action: "View student offers" },
            { href: "/corporate/enquire", eyebrow: "Business and institutions", title: "Request a quotation", detail: "Tell our team about your equipment or supply requirements.", action: "Make an enquiry" },
            { href: "/contact", eyebrow: "Personal assistance", title: "Talk to our team", detail: "Get help choosing products or understanding our services.", action: "Contact Classic Computers" },
            { href: "/account/wishlist", eyebrow: "Saved products", title: "Your wishlist", detail: "Return to products you have saved for later.", action: "View wishlist" },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="group flex min-h-[164px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-700">{item.eyebrow}</span>
              <span className="mt-2 text-base font-extrabold text-navy-950">{item.title}</span>
              <span className="mt-1 flex-1 text-sm leading-5 text-slate-600">{item.detail}</span>
              <span className="mt-4 text-xs font-bold text-blue-800 group-hover:text-navy-950">{item.action} ↗</span>
            </Link>
          ))}
        </div>
      </section>



      <section aria-labelledby="account-shortcuts-heading" className="space-y-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">Account management</p>
          <h2 id="account-shortcuts-heading" className="mt-1 text-xl font-extrabold tracking-tight text-slate-950">Account tools</h2>
          <p className="mt-1 text-sm text-slate-600">Manage your saved details, documents and updates.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[
            ["/account/profile", "Personal profile"],
            ["/account/addresses", "Saved addresses"],
            ["/account/notifications", "Notifications"],
            ["/account/quotations", "My quotations"],
            ["/account/invoices", "My invoices"],
            ["/account/wishlist", "Wishlist"],
          ].map(([href, label]) => (
            <Link key={href as string} href={href as string} className="group flex min-h-[82px] items-center rounded-xl border border-blue-100 bg-white px-3 py-3 text-sm font-bold text-slate-800 shadow-[0_4px_16px_rgba(29,78,216,0.045)] transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:px-4">
              <span className="flex-1">{label}</span>
              <span aria-hidden="true" className="text-blue-700 transition-transform group-hover:translate-x-0.5">↗</span>
            </Link>
          ))}
        </div>
      </section>

      {(summary.unreadNotificationCount ?? 0) > 0 || studentVerification?.status === "pending" ? (
        <section aria-label="Account notices" className="space-y-2">
          {studentVerification?.status === "pending" ? (
            <Link href="/account/student-verification" className="flex min-h-12 items-center rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 transition-colors hover:border-amber-300 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700">
              <span><strong>Student verification pending.</strong> Your application is awaiting staff review.</span>
            </Link>
          ) : null}
          {summary.unreadNotificationCount !== null && summary.unreadNotificationCount > 0 ? (
            <Link href="/account/notifications" className="flex min-h-12 items-center rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 transition-colors hover:border-sky-300 hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700">
              <span><strong>{summary.unreadNotificationCount} unread notification{summary.unreadNotificationCount === 1 ? "" : "s"}.</strong> Review your latest account updates.</span>
            </Link>
          ) : null}
        </section>
      ) : null}


    </div>
  );
}
