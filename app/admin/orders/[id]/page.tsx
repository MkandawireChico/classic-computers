import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { getAdminOrderById } from "@/lib/data/admin/orders";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/format/money";
import { OrderStatusControls } from "@/components/admin/order-status-controls";
import { InternalNotesEditor } from "@/components/admin/internal-notes-editor";
import { AdminDetailHeader } from "@/components/admin/admin-detail-header";
import { AdminOrderPaymentCard } from "@/components/admin/admin-order-payment-card";
import { PaymentTransactionForm } from "@/components/admin/payment-transaction-form";
import { OrderInvoiceControl } from "@/components/admin/order-invoice-control";
import { CourierDispatchManager } from "@/components/admin/courier-dispatch-manager";
import { OrderFulfilmentReadiness } from "@/components/admin/order-fulfilment-readiness";
import { OrderPhysicalFulfilment } from "@/components/admin/order-physical-fulfilment";

export default async function AdminOrderDetailPage({ params }: { params: { id: string } }) {
  await requirePermission("orders.read");
  const order = await getAdminOrderById(params.id);
  if (!order) notFound();

  const totalPaid = order.paymentTransactions.reduce((sum, transaction) => sum + (transaction.transaction_type === "payment" ? Number(transaction.amount) : 0), 0);
  const totalRefunded = order.paymentTransactions.reduce((sum, transaction) => sum + (transaction.transaction_type === "refund" ? Number(transaction.amount) : 0), 0);
  const totalReceived = totalPaid - totalRefunded;
  const outstandingBalance = order.payment_status === "refunded" || order.payment_status === "partially_refunded"
    ? 0
    : Math.max(order.total - totalReceived, 0);
  const refundableBalance = Math.max(totalReceived, 0);
  const needsLegacyReconciliation = order.paymentTransactions.length === 0 && order.payment_status !== "unpaid";

  return (
    <div className="space-y-5">
      <AdminDetailHeader
        eyebrow="Commerce · Order desk"
        title={`Order ${order.order_number}`}
        description={`Placed ${new Date(order.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}. Review items, customer details, payment and fulfilment.`}
        backHref="/admin/orders"
        backLabel="Back to orders"
      />

      <OrderFulfilmentReadiness
        fulfillmentType={order.fulfillment_type}
        orderStatus={order.order_status}
        total={order.total}
        verifiedReceived={totalReceived}
        stockAllocation={order.stockAllocation}
        courierDispatch={order.courierDispatch}
        hasCourier={Boolean(order.delivery_snapshot?.courier?.provider)}
      />

      <section aria-label="Order summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Order total</p>
          <p className="mt-2 text-xl font-extrabold tabular-nums text-navy-950">{formatMoney(order.total)}</p>
          <p className="mt-1 text-xs text-slate-500">{order.items.length} product line{order.items.length === 1 ? "" : "s"}</p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Order status</p>
          <div className="mt-3"><Badge variant={order.order_status === "completed" ? "success" : order.order_status === "cancelled" ? "danger" : order.order_status === "pending" ? "warning" : "info"}>{order.order_status.replace(/_/g, " ")}</Badge></div>
          <p className="mt-2 text-xs text-slate-500">Current fulfilment stage</p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Payment status</p>
          <div className="mt-3"><Badge variant={order.payment_status === "paid" ? "success" : order.payment_status === "unpaid" ? "warning" : "info"}>{order.payment_status.replace(/_/g, " ")}</Badge></div>
          <p className="mt-2 text-xs text-slate-500">Verified received: {formatMoney(totalReceived)}</p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-white p-4 shadow-sm">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-500">Fulfilment</p>
          <p className="mt-2 text-xl font-extrabold capitalize text-navy-950">{order.fulfillment_type}</p>
          <p className="mt-1 text-xs text-slate-500">{order.fulfillment_type === "delivery" ? "Courier or local delivery" : "Customer collection"}</p>
        </div>
      </section>

      <OrderPhysicalFulfilment orderId={order.id} items={order.items} initial={order.physicalFulfilment} />

      <section aria-label="Order and customer information" className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <div className="divide-y divide-surface-border">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium text-gray-900">{item.product_name_snapshot}</p>
                    <p className="break-words text-xs text-gray-500">
                      {item.sku_snapshot} · {item.quantity} × {formatMoney(item.unit_price)}
                      {item.discount_amount > 0 ? ` (−${formatMoney(item.discount_amount)})` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 font-medium tabular-nums text-gray-900">{formatMoney(item.line_total)}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-surface-border pt-3 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatMoney(order.subtotal)}</span>
              </div>
              {order.discount_total > 0 ? (
                <div className="flex justify-between text-gray-600">
                  <span>Discount</span>
                  <span>-{formatMoney(order.discount_total)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-base font-semibold text-gray-900">
                <span>Total</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>
          </Card>

          {order.fulfillment_type === "delivery" ? (
            <Card>
              <CardHeader>
                <CardTitle>Delivery details</CardTitle>
              </CardHeader>
              {order.delivery_snapshot ? (
                <div className="space-y-1 break-words text-sm text-slate-700">
                  {order.delivery_snapshot.full_name ? <p className="font-semibold text-slate-950">{order.delivery_snapshot.full_name}</p> : null}
                  {order.delivery_snapshot.line1 ? <p className="break-words">{order.delivery_snapshot.line1}</p> : null}
                  {order.delivery_snapshot.line2 ? <p className="break-words">{order.delivery_snapshot.line2}</p> : null}
                  <p>{[order.delivery_snapshot.city, order.delivery_snapshot.district].filter(Boolean).join(", ") || "Location not recorded"}</p>
                  {order.delivery_snapshot.courier?.provider ? (
                    <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm text-brand-950">
                      <p className="font-bold">Courier: {order.delivery_snapshot.courier.provider === "other" ? order.delivery_snapshot.courier.other_name : ({
                        cts: "CTS Courier", speed: "Speed Courier", malawi_posts: "Malawi Posts Corporation",
                        ankolo: "Ankolo.com Courier", ampex: "Ampex Courier", g4s: "G4S Secure Logistics",
                        kwezy: "Kwezy Courier", sososo: "SOSOSO Courier", nala: "Tam Tam / Nala Courier",
                        smart_deliveries: "Smart Deliveries",
                      } as Record<string, string>)[order.delivery_snapshot.courier.provider]}</p>
                      <p>{order.delivery_snapshot.courier.delivery_mode === "office_pickup" ? "Courier office collection" : "Home / business delivery"}</p>
                      <p className="mt-1 text-xs">Usual courier charge: around MWK 30,000 per laptop. Home delivery usually costs extra. Customer pays the courier directly. No courier charge is included in the order total.</p>
                    </div>
                  ) : null}
                  {order.delivery_snapshot.phone ? <a href={`tel:${order.delivery_snapshot.phone}`} className="mt-2 inline-flex font-semibold text-brand-700 hover:text-brand-900">{order.delivery_snapshot.phone}</a> : null}
                  <p className="pt-2 text-xs text-slate-500">Address snapshot captured when the order was placed.</p>
                </div>
              ) : (
                <p className="text-sm leading-6 text-amber-800">No delivery address snapshot is available for this historical order. Contact the customer before arranging dispatch.</p>
              )}
              {order.delivery_snapshot?.courier?.provider ? (
                <CourierDispatchManager orderId={order.id} initial={order.courierDispatch as any} />
              ) : null}
            </Card>
          ) : (
            <Card>
              <CardHeader><CardTitle>Collection method</CardTitle></CardHeader>
              <p className="text-sm leading-6 text-slate-600">Customer selected pickup. Move the order to Ready for pickup after preparation and stock checks are complete.</p>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Status history</CardTitle>
            </CardHeader>
            {order.statusHistory.length === 0 ? (
              <p role="status" className="text-sm text-gray-500">No order status history has been recorded.</p>
            ) : (
              <ol aria-label="Order status history" className="space-y-2 border-l border-surface-border pl-4">
                {order.statusHistory.map((event, i) => (
                  <li key={i} className="text-sm text-gray-600">
                    <span className="font-medium capitalize text-gray-900">{event.to_status.replace(/_/g, " ")}</span>
                    {event.from_status ? <span className="text-xs text-slate-500"> · from {event.from_status.replace(/_/g, " ")}</span> : null}
                    <span className="mt-1 block text-xs text-slate-500">{new Date(event.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-4">
          <Card>
            <CardHeader><CardTitle>Customer invoice</CardTitle></CardHeader>
            <OrderInvoiceControl orderId={order.id} />
          </Card>
          <AdminOrderPaymentCard
            paymentMethod={order.payment_method}
            paymentStatus={order.payment_status}
            total={order.total}
            notes={order.notes}
            hasVerifiedTransactions={order.paymentTransactions.length > 0}
          />
          {needsLegacyReconciliation ? (
            <Card>
              <CardHeader><CardTitle>Historical payment record needs reconciliation</CardTitle></CardHeader>
              <p className="text-sm leading-6 text-amber-800">
                This order has a historical “{order.payment_status}” status but no verified transaction entries. Confirm the original payment in the provider account, then record the verified amount below. Do not issue a refund until the payment has been reconciled.
              </p>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Payment balance</CardTitle>
            </CardHeader>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600"><span>Verified net received</span><strong className="text-slate-900">{formatMoney(totalReceived)}</strong></div>
              <div className="flex justify-between text-slate-600"><span>Outstanding</span><strong className="text-slate-900">{formatMoney(outstandingBalance)}</strong></div>
              <div className="flex justify-between text-slate-600"><span>Total refunded</span><strong className="text-slate-900">{formatMoney(totalRefunded)}</strong></div>
              <div className="flex justify-between text-slate-600"><span>Available to refund</span><strong className="text-slate-900">{formatMoney(refundableBalance)}</strong></div>
            </div>
          </Card>
          <PaymentTransactionForm
            orderId={order.id}
            currency={order.currency}
            paymentMethod={order.payment_method}
            outstanding={outstandingBalance}
            refundable={refundableBalance}
          />
          <Card>
            <CardHeader><CardTitle>Verified transactions</CardTitle></CardHeader>
            {order.paymentTransactions.length === 0 ? (
              <p role="status" className="text-sm text-gray-500">No verified payment or refund transactions recorded.</p>
            ) : (
              <ol aria-label="Verified payment and refund transactions" className="space-y-3">
                {order.paymentTransactions.map((transaction) => (
                  <li key={transaction.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-slate-900">{transaction.transaction_type} · {transaction.provider}</span>
                      <strong className={transaction.transaction_type === "refund" ? "text-rose-700" : "text-emerald-700"}>{transaction.transaction_type === "refund" ? "−" : "+"}{formatMoney(Number(transaction.amount))}</strong>
                    </div>
                    {transaction.provider_reference ? <p className="mt-1 text-xs text-slate-500">Reference: {transaction.provider_reference}</p> : null}
                    <p className="mt-1 text-xs text-slate-500">{new Date(transaction.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Payment status history</CardTitle>
            </CardHeader>
            {order.paymentHistory.length === 0 ? (
              <p role="status" className="text-sm text-gray-500">No payment status changes recorded.</p>
            ) : (
              <ol aria-label="Payment status history" className="space-y-3 border-l border-surface-border pl-4">
                {order.paymentHistory.map((event, index) => (
                  <li key={index} className="text-sm text-gray-600">
                    <p className="font-semibold capitalize text-gray-900">
                      {event.from_status ? event.from_status.replace(/_/g, " ") + " → " : ""}
                      {event.to_status.replace(/_/g, " ")}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {new Date(event.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-xs leading-5 text-slate-500">
              This history records payment-status changes. Verified payment amounts, provider references and refunds appear in the transaction ledger above.
            </p>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Order progress</CardTitle>
            </CardHeader>
            <div className="mb-3 flex gap-2">
              <Badge variant="info">{order.order_status.replace(/_/g, " ")}</Badge>
            </div>
            <OrderStatusControls
              orderId={order.id}
              currentStatus={order.order_status}
              fulfillmentType={order.fulfillment_type}
            />
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <div className="space-y-2 text-sm">
              <div>
                <p className="break-words font-semibold text-slate-950">{order.customer_name ?? order.guest_name ?? "Customer details unavailable"}</p>
                <p className="text-xs text-slate-500">{order.customer_id ? "Registered customer" : "Guest checkout"}</p>
              </div>
              {order.customer_phone || order.guest_phone ? (
                <a href={`tel:${order.customer_phone ?? order.guest_phone}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-surface-border px-3 py-2 font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                  <span aria-hidden="true">☎</span>{order.customer_phone ?? order.guest_phone}
                </a>
              ) : <p className="text-xs text-slate-500">No phone number supplied.</p>}
              {order.guest_email ? (
                <a href={`mailto:${order.guest_email}`} className="inline-flex min-h-11 max-w-full items-center break-all text-sm font-medium text-brand-700 transition hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{order.guest_email}</a>
              ) : null}
              {!order.customer_id ? <Badge variant="neutral">Guest order</Badge> : null}
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                <p className="capitalize">{order.fulfillment_type} · {["pay_at_shop", "bank_transfer", "mobile_money"].includes(order.payment_method) ? order.payment_method.replace(/_/g, " ") : "Contact team"}</p>
                {order.delivery_snapshot?.phone && order.delivery_snapshot.phone !== (order.customer_phone ?? order.guest_phone) ? (
                  <p className="mt-1">Delivery contact: {order.delivery_snapshot.phone}</p>
                ) : null}
              </div>
            </div>
          </Card>

          {order.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Customer notes</CardTitle>
              </CardHeader>
              <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{order.notes}</p>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Internal notes (staff only)</CardTitle>
            </CardHeader>
            <InternalNotesEditor orderId={order.id} initialNotes={order.internal_notes ?? ""} />
          </Card>
        </div>
      </section>
    </div>
  );
}
