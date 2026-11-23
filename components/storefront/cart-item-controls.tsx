"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { updateCartItemQuantityAction, removeCartItemAction } from "@/app/(storefront)/cart/actions";

export function CartItemControls({ cartItemId, quantity, productName }: { cartItemId: string; quantity: number; productName: string }) {
  const router = useRouter();
  const [value, setValue] = useState(quantity);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => setValue(quantity), [quantity]);

  async function commitQuantity(next: number) {
    if (isPending) return;
    const clamped = Math.max(1, Math.min(20, next));
    setError(null);
    setNotice(null);
    setValue(clamped);
    setIsPending(true);

    try {
      const result = await updateCartItemQuantityAction({ cartItemId, quantity: clamped });
      if (!result.success) {
        setValue(quantity);
        setError(result.error);
        return;
      }
      setNotice(`${productName} quantity updated.`);
      router.refresh();
    } catch (err) {
      console.error("Cart quantity update failed:", err);
      setValue(quantity);
      setError("Could not update quantity. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleRemove() {
    if (isPending) return;
    setError(null);
    setNotice(null);
    setIsPending(true);

    try {
      const result = await removeCartItemAction({ cartItemId });
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch (err) {
      console.error("Cart item removal failed:", err);
      setError("Could not remove item. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col items-end gap-1.5">
      <div role="group" aria-label={`Quantity for ${productName}`} className="flex items-center rounded-xl border border-surface-border bg-white" aria-busy={isPending}>
        <button
          type="button"
          aria-label={`Decrease ${productName} quantity`}
          onClick={() => commitQuantity(value - 1)}
          disabled={isPending || value <= 1}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-l-xl text-navy-700 transition hover:bg-surface-muted focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-35"
        >
          −
        </button>
        <span className="w-8 text-center text-sm font-semibold tabular-nums text-navy-950" aria-live="polite" aria-label={`Quantity: ${value}`}>
          {value}
        </span>
        <button
          type="button"
          aria-label={`Increase ${productName} quantity`}
          onClick={() => commitQuantity(value + 1)}
          disabled={isPending || value >= 20}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-r-xl text-navy-700 transition hover:bg-surface-muted focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-35"
        >
          +
        </button>
      </div>
      <button
        type="button"
        onClick={handleRemove}
        aria-label={`Remove ${productName} from cart`}
        disabled={isPending}
        className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-navy-500 underline-offset-4 transition hover:bg-rose-50 hover:text-rose-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Remove
      </button>
      {error ? <p role="alert" aria-atomic="true" className="max-w-48 break-words text-right text-xs font-medium text-rose-700">{error}</p> : null}
      {notice ? <p role="status" aria-live="polite" className="max-w-48 text-right text-xs font-medium text-emerald-700">{notice}</p> : null}
      {isPending ? <span role="status" aria-live="polite" className="text-[11px] text-navy-500">Updating…</span> : null}
    </div>
  );
}
