"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { updateOrderStatusAction } from "@/app/admin/orders/actions";

const NEXT_STATUS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_pickup", "out_for_delivery", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  out_for_delivery: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  refunded: [],
};

export function OrderStatusControls({
  orderId,
  currentStatus,
  fulfillmentType,
}: {
  orderId: string;
  currentStatus: string;
  fulfillmentType: string;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancellation, setConfirmCancellation] = useState(false);

  const statusOptions = (NEXT_STATUS[currentStatus] ?? []).filter((status) => {
    if (status === "ready_for_pickup") return fulfillmentType === "pickup";
    if (status === "out_for_delivery") return fulfillmentType === "delivery";
    return true;
  });

  async function handleStatus(newStatus: string, confirmed = false) {
    if (isPending) return;
    if (newStatus === "cancelled" && !confirmed) {
      setConfirmCancellation(true);
      return;
    }
    setError(null);
    setIsPending(true);
    try {
      const result = await updateOrderStatusAction({ orderId, newStatus });
      if (!result.success) setError(result.error);
      else router.refresh();
    } catch {
      setError("We could not update the order status. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      {confirmCancellation ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4" role="group" aria-label="Confirm order cancellation">
          <h3 className="text-sm font-bold text-rose-950">Cancel this order?</h3>
          <p className="mt-1 text-sm leading-5 text-rose-900">Check the payment and fulfilment records before confirming. Cancellation does not replace any required refund or courier reconciliation.</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => setConfirmCancellation(false)}>Keep order</Button>
            <Button type="button" variant="danger" disabled={isPending} isLoading={isPending} onClick={() => { setConfirmCancellation(false); void handleStatus("cancelled", true); }}>Confirm cancellation</Button>
          </div>
        </div>
      ) : null}

      {statusOptions.length > 0 ? (
        <div>
          <p id="order-status-actions-label" className="mb-1 text-xs font-medium uppercase text-gray-500">Move order to</p>
          <div className="flex flex-wrap gap-2" aria-labelledby="order-status-actions-label" aria-busy={isPending}>
            {statusOptions.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === "cancelled" ? "danger" : "outline"}
                isLoading={isPending}
                disabled={isPending}
                onClick={() => handleStatus(s)}
              >
                {s.replace(/_/g, " ")}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-gray-500">This order status is final.</p>
      )}

    </div>
  );
}
