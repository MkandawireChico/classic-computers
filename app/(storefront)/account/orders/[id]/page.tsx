import { notFound } from "next/navigation";
import Link from "next/link";
import { AccountPageHeader } from "@/components/storefront/account-page-header";
import Image from "next/image";
import { getMyOrderById } from "@/lib/data/orders";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";
import { getMyReviewStatuses } from "@/lib/data/customer-reviews";
import { CustomerReviewAction } from "@/components/storefront/customer-review-action";
import { getManualPaymentProviderFromNotes } from "@/lib/payments/manual-payment";
import { CopyPaymentValue } from "@/components/storefront/copy-payment-value";

export default async function OrderDetailPage({ params }: { params: { id: string } }) {
  const order = await getMyOrderById(params.id);
  if (!order) notFound();
  const reviewStatuses = await getMyReviewStatuses({ orderIds: [order.id] });
  const paymentProvider = getManualPaymentProviderFromNotes(order.payment_method, order.notes);
  const courier = (order.delivery_snapshot as any)?.courier as { provider?: string; other_name?: string | null; delivery_mode?: string } | undefined;
  const courierNames: Record<string, string> = { cts: "CTS Courier", speed: "Speed Courier", malawi_posts: "Malawi Posts Corporation", ankolo: "Ankolo.com Courier", ampex: "Ampex Courier", g4s: "G4S Secure Logistics", kwezy: "Kwezy Courier", sososo: "SOSOSO Courier", nala: "Tam Tam / Nala Courier", smart_deliveries: "Smart Deliveries" };
  const courierName = courier?.provider === "other" ? courier.other_name : courier?.provider ? courierNames[courier.provider] : null;
  const totalPaid = order.paymentTransactions.reduce((sum, transaction) => sum + (transaction.transaction_type === "payment" ? Number(transaction.amount) : 0), 0);
  const totalRefunded = order.paymentTransactions.reduce((sum, transaction) => sum + (transaction.transaction_type === "refund" ? Number(transaction.amount) : 0), 0);
  const totalReceived = totalPaid - totalRefunded;
  // A refund is reported separately. It must not hide an unpaid part of the
  // original order, so calculate the balance from verified payments.
  const outstandingBalance = order.payment_status === "refunded"
    ? 0
    : Math.max(order.total - totalPaid, 0);
  const hasVerifiedTransactions = order.paymentTransactions.length > 0;
  const shouldShowPaymentInstructions = Boolean(paymentProvider)
    && (
      order.payment_status === "unpaid"
      || (["partial", "partially_refunded"].includes(order.payment_status) && hasVerifiedTransactions && outstandingBalance > 0)
    );
  const amountToSend = outstandingBalance > 0 ? outstandingBalance : order.total;
  const isBankProvider = paymentProvider && "accountNumber" in paymentProvider;
  const walletNumber = paymentProvider && "walletNumber" in paymentProvider ? paymentProvider.walletNumber : null;
  const paymentCopyDetails = paymentProvider
    ? [
        paymentProvider.name,
        `Account holder: ${paymentProvider.accountHolder}`,
        isBankProvider ? `Account number: ${paymentProvider.accountNumber}` : `Wallet number: ${walletNumber}`,
        ...(isBankProvider ? [`Branch: ${paymentProvider.branch}`] : []),
        `Order: ${order.order_number}`,
        `Amount to send: ${formatMoney(amountToSend)}`,
      ].join("\n")
    : null;

  return (
    <div className="space-y-5">
      <AccountPageHeader
        eyebrow="Purchases · Order details"
        title={order.order_number}
        description={`Placed ${new Date(order.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}. Follow payment and fulfilment progress for this purchase.`}
      />
      <div className="flex flex-wrap gap-2">
        <Badge variant="info">{order.order_status.replace(/_/g, " ")}</Badge>
        <Badge variant={order.payment_status === "paid" ? "success" : order.payment_status === "refunded" || order.payment_status === "partially_refunded" ? "neutral" : "warning"}>{order.payment_status.replace(/_/g, " ")}</Badge>
        <Badge variant="neutral">{order.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}</Badge>
      </div>

      {paymentProvider && paymentCopyDetails && shouldShowPaymentInstructions ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_42px_rgba(15,23,42,0.04)] sm:p-6" aria-labelledby="order-payment-heading">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-800">Payment still required</p>
          <h2 id="order-payment-heading" className="mt-1 text-lg font-bold text-navy-950">
            Pay using {paymentProvider.name}
          </h2>
          <p className="mt-2 text-sm leading-6 text-navy-700">
            Send the outstanding amount below. Include your order number as the payment reference where possible. Your order status updates after our team verifies the transaction.
          </p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <PaymentDetail label="Account holder" value={paymentProvider.accountHolder} />
            {isBankProvider ? (
              <>
                <PaymentDetail label="Account number" value={paymentProvider.accountNumber} />
                <PaymentDetail label="Branch" value={paymentProvider.branch} />
              </>
            ) : null}
            {walletNumber ? <PaymentDetail label="Wallet number" value={walletNumber} /> : null}
            <PaymentDetail label="Order number" value={order.order_number} />
            <PaymentDetail label="Amount to send" value={formatMoney(amountToSend)} />
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {isBankProvider ? <CopyPaymentValue value={paymentProvider.accountNumber} label="account number" /> : null}
            {walletNumber ? <CopyPaymentValue value={walletNumber} label="wallet number" /> : null}
            <CopyPaymentValue value={paymentCopyDetails} label="payment details" />
          </div>
        </section>
      ) : null}

      {order.payment_status === "partial" && !hasVerifiedTransactions ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6" role="status">
          <p className="text-sm font-bold text-amber-950">Partial payment recorded</p>
          <p className="mt-1 text-sm leading-6 text-amber-900">
            Our payment records do not yet show a verified remaining balance. Contact our team before sending another payment so we confirm the exact amount due.
          </p>
        </section>
      ) : null}
      {!hasVerifiedTransactions && ["paid", "partial"].includes(order.payment_status) ? (
        <section className="rounded-2xl border border-surface-border bg-surface-muted p-5 sm:p-6" role="status">
          <p className="text-sm font-bold text-navy-950">Payment record</p>
          <p className="mt-1 text-sm leading-6 text-navy-700">
            The payment status is available, but detailed transaction history is not available for this order. Contact our team if you need payment or refund confirmation.
          </p>
        </section>
      ) : null}

      {order.payment_status === "partially_refunded" ? (
        <section className="rounded-2xl border border-surface-border bg-surface-muted p-5 sm:p-6" role="status">
          <p className="text-sm font-bold text-navy-950">Partial refund recorded</p>
          <p className="mt-1 text-sm leading-6 text-navy-700">
            {hasVerifiedTransactions
              ? `We have recorded a refund of ${formatMoney(totalRefunded)}. Any remaining balance is shown in the payment summary above.`
              : "The order has a partial-refund status, but detailed transaction records are unavailable. Contact our team to confirm the refund amount."} Contact our team if you need further transaction details.
          </p>
        </section>
      ) : null}
      {order.payment_status === "refunded" ? (
        <section className="rounded-2xl border border-surface-border bg-surface-muted p-5 sm:p-6" role="status">
          <p className="text-sm font-bold text-navy-950">Payment marked as refunded</p>
          <p className="mt-1 text-sm leading-6 text-navy-700">Contact our team if you need the refund transaction details.</p>
        </section>
      ) : null}

      {hasVerifiedTransactions ? (
        <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="verified-payments-heading">
          <h2 id="verified-payments-heading" className="text-sm font-bold text-navy-950">Verified payments and refunds</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <PaymentDetail label="Net amount retained" value={formatMoney(totalReceived)} />
            <PaymentDetail label="Total refunded" value={formatMoney(totalRefunded)} />
            <PaymentDetail label="Order total" value={formatMoney(order.total)} />
            <PaymentDetail label="Outstanding balance" value={formatMoney(outstandingBalance)} />
          </div>
          <ol aria-label="Verified payment and refund transactions" className="mt-4 space-y-3">
            {order.paymentTransactions.map((transaction) => (
              <li key={transaction.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-surface-border pt-3 text-sm">
                <div>
                  <p className="font-semibold capitalize text-navy-950">{transaction.transaction_type} · {transaction.provider}</p>
                  {transaction.provider_reference ? <p className="mt-1 text-xs text-slate-500">Reference: {transaction.provider_reference}</p> : null}
                  <p className="mt-1 text-xs text-slate-500">{new Date(transaction.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</p>
                </div>
                <p className={transaction.transaction_type === "refund" ? "font-semibold text-rose-700" : "font-semibold text-emerald-700"}>
                  {transaction.transaction_type === "refund" ? "−" : "+"}{formatMoney(Number(transaction.amount))}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {order.paymentHistory.length > 0 ? (
        <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="payment-history-heading">
          <h2 id="payment-history-heading" className="text-sm font-bold text-navy-950">Payment updates</h2>
          <ol aria-label="Payment status history" className="mt-4 space-y-3 border-l border-surface-border pl-4">
            {order.paymentHistory.map((event, index) => (
              <li key={index} className="text-sm text-navy-700">
                <p className="font-semibold capitalize text-navy-950">
                  {event.from_status ? event.from_status.replace(/_/g, " ") + " → " : ""}
                  {event.to_status.replace(/_/g, " ")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(event.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            These updates show payment status changes. Contact our team for individual transaction or refund details.
          </p>
        </section>
      ) : null}

      {order.fulfillment_type === "delivery" && order.delivery_snapshot ? (
        <section aria-labelledby="order-delivery-address-heading" className="rounded-2xl border border-surface-border bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.045)] sm:p-6">
          <h2 id="order-delivery-address-heading" className="mb-2 text-sm font-bold text-navy-950">{courier ? "Courier delivery" : "Delivery address"}</h2>
          {order.delivery_snapshot.full_name ? <p>{order.delivery_snapshot.full_name}</p> : null}
          {order.delivery_snapshot.line1 ? <p className="break-words">{order.delivery_snapshot.line1}</p> : null}
          {order.delivery_snapshot.line2 ? <p className="break-words">{order.delivery_snapshot.line2}</p> : null}
          <p>{[order.delivery_snapshot.city, order.delivery_snapshot.district].filter(Boolean).join(", ")}</p>
          {order.delivery_snapshot.phone ? <p>{order.delivery_snapshot.phone}</p> : null}
          {courierName ? <p className="mt-2 font-semibold text-navy-950">Courier: {courierName}</p> : null}
          {courier ? <p>{courier.delivery_mode === "office_pickup" ? "Collect from the courier's office" : "Home / business delivery"}</p> : null}
          {courier ? <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-950">The usual courier charge is around MWK 30,000 per laptop. The final amount depends on the courier, route and delivery method. Home delivery usually costs extra. Pay the courier directly when collecting the parcel or receiving delivery. No courier charge is included in your order total.</p> : null}
          {order.courierDispatch ? (
            <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4" aria-live="polite">
              <p className="text-xs font-bold uppercase tracking-wide text-brand-800">Courier progress</p>
              <p className="mt-1 font-semibold capitalize text-navy-950">{order.courierDispatch.dispatch_status.replace(/_/g, " ")}</p>
              {order.courierDispatch.tracking_reference ? <p className="mt-1 text-sm text-navy-800">Tracking reference: <span className="font-semibold">{order.courierDispatch.tracking_reference}</span></p> : null}
              {order.courierDispatch.customer_update ? <p className="mt-2 text-sm leading-6 text-navy-800">{order.courierDispatch.customer_update}</p> : null}
              {order.courierDispatch.dispatched_at ? <p className="mt-2 text-xs text-slate-600">Handed to courier: {new Date(order.courierDispatch.dispatched_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</p> : null}
              {order.courierDispatch.delivered_at ? <p className="mt-1 text-xs text-slate-600">Delivered: {new Date(order.courierDispatch.delivered_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</p> : null}
            </div>
          ) : null}
          <p className="mt-3 text-xs leading-5 text-slate-500">
            This is the address recorded when the order was placed and won&apos;t change if your
            saved address changes later.
          </p>
        </section>
      ) : order.fulfillment_type === "delivery" ? (
        <p className="mt-4 text-xs text-gray-500">
          This order predates delivery-address history tracking, so no address snapshot is
          available for it.
        </p>
      ) : null}

      <section aria-label="Items in this order" className="divide-y divide-slate-200 rounded-2xl border border-surface-border bg-white shadow-[0_4px_18px_rgba(15,23,42,0.045)]">
        {order.items.map((item) => (
          <div key={item.id} className="flex flex-col gap-4 p-4 text-sm sm:flex-row sm:items-start sm:justify-between sm:p-5">
            <div className="flex min-w-0 gap-3">
              {item.image_url ? (
                <Image src={item.image_url} alt="" width={72} height={72} className="h-[72px] w-[72px] shrink-0 rounded-lg border border-surface-border object-contain" />
              ) : null}
              <div className="min-w-0">
                <p className="break-words font-semibold text-navy-950">{item.product_name_snapshot}</p>
                <p className="mt-1 text-navy-700">
                  {item.quantity} × {formatMoney(item.unit_price)}
                </p>
                <CustomerReviewAction
                  type="product"
                  transactionId={order.id}
                  productId={item.product_id}
                  eligible={order.order_status === "completed"}
                  review={reviewStatuses.products[`${order.id}:${item.product_id}`]}
                  label="product"
                />
              </div>
            </div>
            <p className="shrink-0 font-semibold text-navy-950">{formatMoney(item.line_total)}</p>
          </div>
        ))}
      </section>

      <section aria-label="Order total" className="ml-auto max-w-md space-y-2 rounded-2xl border border-surface-border bg-white p-5 text-sm shadow-sm sm:p-6">
        <div className="flex justify-between text-navy-700">
          <span>Subtotal</span>
          <span>{formatMoney(order.subtotal)}</span>
        </div>
        {order.discount_total > 0 ? (
          <div className="flex justify-between text-navy-700">
            <span>Discount</span>
            <span>-{formatMoney(order.discount_total)}</span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-surface-border pt-3 text-base font-bold text-navy-950">
          <span>Total</span>
          <span>{formatMoney(order.total)}</span>
        </div>
      </section>

      <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="order-updates-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-700">Order fulfilment</p>
            <h2 id="order-updates-heading" className="mt-1 text-base font-bold text-navy-950">Order updates</h2>
          </div>
          <Badge variant="info">{order.order_status.replace(/_/g, " ")}</Badge>
        </div>
        {order.statusHistory.length > 0 ? (
          <ol aria-label="Order fulfilment status history" className="mt-5 space-y-4 border-l border-surface-border pl-4">
            {order.statusHistory.map((event, index) => (
              <li key={index} className="relative text-sm">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-600 ring-1 ring-brand-200" />
                <p className="font-semibold capitalize text-navy-950">{event.to_status.replace(/_/g, " ")}</p>
                {event.from_status ? (
                  <p className="mt-0.5 text-xs text-slate-500">Moved from {event.from_status.replace(/_/g, " ")}</p>
                ) : null}
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(event.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p role="status" className="mt-4 text-sm leading-6 text-navy-700">Your order has been received. Updates will appear here as our team processes the purchase.</p>
        )}
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/account/orders" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-brand-500 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          Back to my orders
        </Link>
      </div>
    </div>
  );
}


function PaymentDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-muted p-3">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words font-bold text-navy-950">{value}</dd>
    </div>
  );
}
