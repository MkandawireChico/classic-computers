"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { addToCartAction } from "@/app/(storefront)/cart/actions";
import { trackInterestEvent } from "@/lib/client/customer-interest-analytics";

export function AddToCartButton({
  productId,
  variantId,
  disabled,
  buyNow = false,
}: {
  productId: string;
  variantId: string | null;
  disabled?: boolean;
  buyNow?: boolean;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  async function handleClick() {
    if (isPending || disabled) return;
    setError(null);
    setAdded(false);
    setIsPending(true);

    try {
      const result = await addToCartAction({ productId, variantId, quantity: 1 });
      if (!result.success) {
        setError(result.error);
        return;
      }

      try {
        trackInterestEvent({ name: "add_to_cart", productId });
      } catch (analyticsError) {
        console.warn("Cart analytics could not be recorded:", analyticsError);
      }
      if (buyNow) {
        router.push("/checkout");
        return;
      }

      setAdded(true);
      router.refresh();
    } catch (err) {
      console.error("Add to cart failed:", err);
      setError("We could not update your cart. Please try again.");
    } finally {
      setIsPending(false);
    }
  }
  return (
    <div className="flex-1">
      <Button
        variant={buyNow ? "outline" : "primary"}
        className={`min-h-12 w-full rounded-lg font-bold shadow-sm transition-colors ${buyNow ? "border border-brand-300 bg-white text-brand-800 hover:bg-brand-50" : "bg-brand-700 text-white hover:bg-brand-800"}`}
        onClick={handleClick}
        isLoading={isPending}
        disabled={disabled || isPending}
      >
        {buyNow ? "Buy now" : added ? "Added to cart" : "Add to cart"}
      </Button>
      {error ? (
        <Alert variant="danger" className="mt-2">
          {error}
        </Alert>
      ) : null}
      {added ? (
        <div className="mt-2 space-y-2" role="status" aria-live="polite">
          <Alert variant="success">Item added to your cart.</Alert>
          {!buyNow ? (
            <Link href="/cart" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand-200 bg-brand-50 px-4 text-sm font-semibold text-brand-800 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              View cart
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
