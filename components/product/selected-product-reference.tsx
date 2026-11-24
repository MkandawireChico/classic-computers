"use client";

import { useMemo } from "react";
import { useProductVariant } from "./product-variant-context";

type ReferenceVariant = {
  id: string;
  sku: string;
  status: "active" | "discontinued";
  is_default: boolean;
};

export function SelectedProductReference({
  productSku,
  variants,
}: {
  productSku: string;
  variants: ReferenceVariant[];
}) {
  const { selectedVariantId } = useProductVariant();
  const activeVariants = useMemo(
    () => variants.filter((variant) => variant.status === "active"),
    [variants],
  );
  const selectedVariant =
    activeVariants.find((variant) => variant.id === selectedVariantId) ??
    activeVariants.find((variant) => variant.is_default) ??
    activeVariants[0] ??
    null;
  const reference = selectedVariant?.sku ?? productSku;

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {selectedVariant ? "Configuration SKU" : "Product reference"}
      </p>
      <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-700" aria-live="polite">
        {reference}
      </p>
    </div>
  );
}
