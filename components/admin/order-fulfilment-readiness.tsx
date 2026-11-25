import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format/money";

type Props = {
  fulfillmentType: string;
  orderStatus: string;
  total: number;
  verifiedReceived: number;
  stockAllocation: { expectedQuantity: number; recordedQuantity: number; movementCount: number; reconciled: boolean };
  courierDispatch: { dispatch_status: string } | null;
  hasCourier: boolean;
};

export function OrderFulfilmentReadiness({
  fulfillmentType, orderStatus, total, verifiedReceived, stockAllocation, courierDispatch, hasCourier,
}: Props) {
  const paymentCleared = total > 0 && verifiedReceived >= total;
  const fulfillmentLabel = hasCourier
    ? courierDispatch?.dispatch_status ?? "ready_for_dispatch"
    : orderStatus;
  const fulfillmentDone = fulfillmentLabel === "delivered" || fulfillmentLabel === "completed";
  const fulfillmentStarted = ["handed_to_courier", "in_transit", "out_for_delivery", "ready_for_pickup", "delivered", "completed"].includes(fulfillmentLabel);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fulfilment readiness</CardTitle>
        <p className="text-xs leading-5 text-slate-500">A coordination view of stock allocation, verified payment and fulfilment progress. These checks do not change order or payment status.</p>
      </CardHeader>
      <ol className="space-y-3">
        <li className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Inventory allocation</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              {stockAllocation.recordedQuantity} of {stockAllocation.expectedQuantity} ordered units have matching checkout sale movements ({stockAllocation.movementCount} movement records).
            </p>
            <p className="mt-1 text-xs text-slate-500">This confirms stock deduction at checkout. Staff must still pick and inspect the physical items.</p>
          </div>
          <Badge variant={stockAllocation.reconciled ? "success" : "warning"}>{stockAllocation.reconciled ? "Reconciled" : "Review"}</Badge>
        </li>
        <li className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Payment verification</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">Verified net received: {formatMoney(verifiedReceived)} of {formatMoney(total)}.</p>
            <p className="mt-1 text-xs text-slate-500">Only provider-confirmed transactions count. Courier charges are excluded.</p>
          </div>
          <Badge variant={paymentCleared ? "success" : "warning"}>{paymentCleared ? "Fully paid" : "Balance outstanding"}</Badge>
        </li>
        <li className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{fulfillmentType === "pickup" ? "Customer collection" : "Delivery progress"}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              {hasCourier ? "Courier handoff: " : "Order progress: "}{String(fulfillmentLabel).replace(/_/g, " ")}.
            </p>
            <p className="mt-1 text-xs text-slate-500">{fulfillmentDone ? "Fulfilment is marked complete." : fulfillmentStarted ? "Fulfilment has started." : "Fulfilment has not started."}</p>
          </div>
          <Badge variant={fulfillmentDone ? "success" : fulfillmentStarted ? "info" : "neutral"}>{fulfillmentDone ? "Complete" : fulfillmentStarted ? "In progress" : "Pending"}</Badge>
        </li>
      </ol>
      {(!stockAllocation.reconciled || !paymentCleared) ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
          Review outstanding checks before releasing the order. Payment and dispatch controls remain separate and retain their existing permissions.
        </p>
      ) : null}
    </Card>
  );
}
