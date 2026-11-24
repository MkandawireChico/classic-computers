"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface ProductVariantContextValue {
  selectedVariantId: string | null;
  setSelectedVariantId: (variantId: string | null) => void;
}

const ProductVariantContext = createContext<ProductVariantContextValue | null>(null);

export function ProductVariantProvider({
  initialVariantId,
  availableVariantIds,
  children,
}: {
  initialVariantId: string | null;
  availableVariantIds: string[];
  children: ReactNode;
}) {
  const [selectedVariantId, setSelectedVariantIdState] = useState<string | null>(initialVariantId);
  const availableIds = useMemo(() => new Set(availableVariantIds), [availableVariantIds]);
  const resolvedVariantId =
    selectedVariantId && availableIds.has(selectedVariantId)
      ? selectedVariantId
      : initialVariantId && availableIds.has(initialVariantId)
        ? initialVariantId
        : availableVariantIds[0] ?? null;

  useEffect(() => {
    if (selectedVariantId !== resolvedVariantId) {
      setSelectedVariantIdState(resolvedVariantId);
    }
  }, [selectedVariantId, resolvedVariantId]);

  const setSelectedVariantId = useCallback((variantId: string | null) => {
    setSelectedVariantIdState(variantId === null || availableIds.has(variantId) ? variantId : resolvedVariantId);
  }, [availableIds, resolvedVariantId]);

  const value = useMemo(
    () => ({ selectedVariantId: resolvedVariantId, setSelectedVariantId }),
    [resolvedVariantId, setSelectedVariantId],
  );

  return (
    <ProductVariantContext.Provider value={value}>
      {children}
    </ProductVariantContext.Provider>
  );
}

export function useProductVariant() {
  const context = useContext(ProductVariantContext);
  if (!context) {
    throw new Error("Product variant components must be rendered inside ProductVariantProvider.");
  }
  return context;
}
