import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getOrderConfirmation } from "@/lib/data/order-confirmation";
import { formatMoney } from "@/lib/format/money";
import { getManualPaymentProviderFromNotes } from "@/lib/payments/manual-payment";
import { CopyPaymentValue } from "@/components/storefront/copy-payment-value";

export const metadata: Metadata = { title: "Order Confirmed", robots: { index: false } };

export default async function OrderConfirmationPage({ params }: { params: { orderNumber: string } }) {
  const order = await getOrderConfirmation(params.orderNumber);
  if (!order) notFound();

  const paymentProvider = getManualPaymentProviderFromNotes(order.payment_method, order.notes);
  const courier = (order.delivery_snapshot as any)?.courier as { provider?: string; other_name?: string | null; delivery_mode?: string } | undefined;
  const courierDisplayNames: Record<string, string> = {
    cts: "CTS Courier",
    speed: "Speed Courier",
    malawi_posts: "Malawi Posts Corporation",
    ankolo: "Ankolo.com Courier",
    ampex: "Ampex Courier",
    g4s: "G4S Secure Logistics",
    kwezy: "Kwezy Courier",
    sososo: "SOSOSO Courier",
    nala: "Tam Tam / Nala Courier",
    smart_deliveries: "Smart Deliveries",
  };
  const courierName = courier?.provider === "other" ? courier.other_name : courier?.provider ? courierDisplayNames[courier.provider] : null;
  const isBankProvider = paymentProvider && "accountNumber" in paymentProvider;
  const accountNumber = isBankProvider ? paymentProvider.accountNumber : null;
  const walletNumber = paymentProvider && "walletNumber" in paymentProvider ? paymentProvider.walletNumber : null;
  const paymentStatus = order.payment_status as "unpaid" | "paid" | "refunded" | "partial" | "partially_refunded";
  const paymentStatusLabel: Record<typeof paymentStatus, string> = {
    unpaid: "Unpaid",
    paid: "Paid and verified",
    refunded: "Refunded",
    partial: "Partially paid",
    partially_refunded: "Partially refunded",
  };
  const paymentMethodLabel = ["pay_at_shop", "bank_transfer", "mobile_money"].includes(order.payment_method) ? order.payment_method.replace(/_/g, " ") : "Contact team";
  const paymentStatusMessage: Record<typeof paymentStatus, string> = {
    unpaid: order.payment_method === "bank_transfer" || order.payment_method === "mobile_money"
      ? "Payment has not yet been verified. Follow the transfer instructions above and include your order number as the reference."
      : order.payment_method === "pay_at_shop"
        ? "Payment is due when you visit the shop. Our team will confirm receipt and update this status."
        : "Payment has not yet been verified. Contact our team for guidance on your selected payment method.",
    paid: "Classic Computers has recorded and verified your payment.",
    refunded: "A refund has been recorded for this order. Contact our team if you need an update.",
    partial: order.has_verified_transactions
      ? "A partial payment has been verified. The remaining balance shown below is still due."
      : "A partial payment is recorded, but transaction details are unavailable. Contact our team to confirm the outstanding balance.",
    partially_refunded: "A partial refund has been recorded. No further payment is due for this order. Contact our team if you need the refund details.",
  };
  const amountDue = order.outstanding_balance;
  const copyDetails = paymentProvider &&
    (paymentStatus === "unpaid" || paymentStatus === "partial") &&
    amountDue !== null &&
    amountDue > 0
    ? [
        paymentProvider.name,
        `Account holder: ${paymentProvider.accountHolder}`,
        isBankProvider ? `Account number: ${paymentProvider.accountNumber}` : `Wallet number: ${walletNumber}`,
        ...(isBankProvider ? [`Branch: ${paymentProvider.branch}`] : []),
        `Order: ${order.order_number}`,
        `Outstanding balance: ${formatMoney(amountDue)}`,
      ].join("\n")
    : null;

  return (
    <main className="min-h-screen bg-[#f7f9fc]">
      <div className="section-shell max-w-5xl py-6 sm:py-9">
        <header className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_18px_52px_rgba(15,23,42,0.05)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Order received</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">Thank you for your order.</h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Your order has been recorded. Keep the order number below for reference.
              </p>
            </div>
            <div className="shrink-0 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Order number</p>
              <p className="mt-1 break-all text-lg font-extrabold tracking-wide text-navy-950">{order.order_number}</p>
            </div>
          </div>
          <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <ConfirmationMeta label="Placed" value={new Date(order.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })} />
            <ConfirmationMeta label="Order status" value={order.order_status.replace(/_/g, " ")} />
            <ConfirmationMeta label="Payment status" value={paymentStatusLabel[paymentStatus] ?? String(order.payment_status).replace(/_/g, " ")} />
            <ConfirmationMeta label="Fulfilment" value={order.fulfillment_type === "pickup" ? "Pickup in-store" : "Delivery"} />
          </div>
        </header>

        {paymentStatus !== "paid" && paymentStatus !== "refunded" && paymentProvider && copyDetails && amountDue !== null && amountDue > 0 ? (
          <section className="mt-6 rounded-2xl border border-brand-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="payment-instructions-heading">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-800">Action required</p>
                <h2 id="payment-instructions-heading" className="mt-1 text-xl font-bold text-navy-950">
                  {paymentStatus === "partial" ? "Pay the outstanding balance" : "Complete payment"} with {paymentProvider.name}
                </h2>
              </div>
              <span className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">Awaiting verification</span>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              {paymentStatus === "partial"
                ? "A partial payment has been verified. Transfer only the outstanding balance shown below."
                : "Payment has not yet been verified. Transfer the amount shown below."} Use your bank&apos;s or mobile provider&apos;s normal process and include the order number as the payment reference where possible.
            </p>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ConfirmationPaymentDetail label="Account holder" value={paymentProvider.accountHolder} />
              {isBankProvider ? (
                <>
                  <ConfirmationPaymentDetail label="Account number" value={paymentProvider.accountNumber} />
                  <ConfirmationPaymentDetail label="Branch" value={paymentProvider.branch} />
                </>
              ) : null}
              {walletNumber ? <ConfirmationPaymentDetail label="Wallet number" value={walletNumber} /> : null}
              <ConfirmationPaymentDetail label="Order number" value={order.order_number} />
              <ConfirmationPaymentDetail label={paymentStatus === "partial" ? "Outstanding balance" : "Amount to send"} value={formatMoney(amountDue)} />
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {accountNumber ? <CopyPaymentValue value={accountNumber} label="account number" /> : null}
              {walletNumber ? <CopyPaymentValue value={walletNumber} label="wallet number" /> : null}
              <CopyPaymentValue value={copyDetails} label="payment details" />
            </div>
          </section>
        ) : null}

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.035)] sm:p-6" aria-labelledby="payment-status-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="payment-status-heading" className="text-base font-bold text-navy-950">Payment status</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${paymentStatus === "paid" ? "bg-emerald-50 text-emerald-800" : paymentStatus === "refunded" || paymentStatus === "partially_refunded" ? "bg-slate-100 text-slate-700" : "bg-amber-50 text-amber-800"}`}>
              {paymentStatusLabel[paymentStatus] ?? String(order.payment_status).replace(/_/g, " ")}
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">{paymentStatusMessage[paymentStatus] ?? "Contact our team for confirmation of your payment status."}</p>
          {order.has_verified_transactions ? (
            <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <ConfirmationPaymentDetail label="Verified amount received" value={formatMoney(order.verified_received)} />
              {order.total_refunded > 0 ? (
                <ConfirmationPaymentDetail label="Total refunded" value={formatMoney(order.total_refunded)} />
              ) : null}
              {order.outstanding_balance !== null ? (
                <ConfirmationPaymentDetail label="Outstanding balance" value={formatMoney(order.outstanding_balance)} />
              ) : null}
            </dl>
          ) : null}
        </section>

        {order.fulfillment_type === "delivery" && order.delivery_snapshot ? (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="delivery-heading">
            <h2 id="delivery-heading" className="text-base font-bold text-navy-950">{courier ? "Courier delivery" : "Delivery address"}</h2>
            <div className="mt-3 text-sm leading-6 text-slate-600">
              {order.delivery_snapshot.full_name ? <p>{order.delivery_snapshot.full_name}</p> : null}
              {order.delivery_snapshot.line1 ? <p>{order.delivery_snapshot.line1}</p> : null}
              {order.delivery_snapshot.line2 ? <p>{order.delivery_snapshot.line2}</p> : null}
              <p>{[order.delivery_snapshot.city, order.delivery_snapshot.district].filter(Boolean).join(", ")}</p>
              {order.delivery_snapshot.phone ? <p>{order.delivery_snapshot.phone}</p> : null}
              {courierName ? <p className="mt-2 font-semibold text-navy-950">Courier: {courierName}</p> : null}
              {courier ? <p>{courier.delivery_mode === "office_pickup" ? "Collect from the courier's office" : "Home / business delivery"}</p> : null}
              {courier ? <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-950">The usual courier charge is around MWK 30,000 per laptop. The final amount depends on the courier, route and delivery method. Home delivery usually costs extra. Pay the courier directly when collecting the parcel or receiving delivery. No courier charge is included in your order total.</p> : null}
            </div>
          </section>
        ) : null}

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="items-heading">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 id="items-heading" className="text-lg font-bold text-navy-950">Items in your order</h2>
            <p className="mt-1 text-xs text-slate-500">{order.items.length} product line{order.items.length === 1 ? "" : "s"}</p>
          </div>
          <div className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm sm:px-6">
                <div>
                  <p className="break-words font-semibold text-slate-900">{item.product_name_snapshot}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.quantity} × {formatMoney(item.unit_price)}</p>
                </div>
                <p className="font-bold tabular-nums text-navy-950">{formatMoney(item.line_total)}</p>
              </div>
            ))}
          </div>
          <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-5 py-5 text-sm sm:px-6">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span><span className="tabular-nums">{formatMoney(order.subtotal)}</span>
            </div>
            {order.discount_total > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span><span className="tabular-nums">−{formatMoney(order.discount_total)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-navy-950">
              <span>Order total</span><span className="tabular-nums">{formatMoney(order.total)}</span>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-navy-950">What happens next?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Our team will contact you using the details supplied at checkout to coordinate your order. Payment status changes only after our team records the relevant payment confirmation.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            {!order.guest_name ? (
              <Link href="/account/orders" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-5 text-sm font-bold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                View your orders
              </Link>
            ) : (
              <p className="text-xs leading-5 text-slate-500">Keep this page and your order number for your records.</p>
            )}
            <Link href="/shop" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition-colors hover:border-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              Continue shopping
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function ConfirmationMeta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">{value}</dd>
    </div>
  );
}

function ConfirmationPaymentDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-bold text-slate-900">{value}</dd>
    </div>
  );
}
