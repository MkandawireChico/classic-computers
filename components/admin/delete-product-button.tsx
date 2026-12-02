"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteProductAction } from "@/app/admin/products/actions";

export function DeleteProductButton({ productId, productName, compact = false }: {
  productId: string;
  productName: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteProductAction(productId);
        if (!result.success) {
          setError(result.error || "The product could not be removed.");
          return;
        }
        setSuccess(true);
        setConfirmOpen(false);
        router.refresh();
      } catch {
        setError("The product could not be removed. Please try again.");
      }
    });
  }

  return (
    <div className="relative inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => { setError(null); setConfirmOpen(true); }}
        disabled={pending || success}
        className={compact
          ? "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          : "inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-white px-4 text-sm font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"}
      >
        {pending ? "Removing…" : success ? "Removed" : "Delete"}
      </button>

      {confirmOpen ? (
        <div role="dialog" aria-modal="true" aria-labelledby={`delete-product-title-${productId}`} className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl">
          <h3 id={`delete-product-title-${productId}`} className="text-sm font-bold text-navy-950">Remove this product?</h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {productName} will be removed from the catalogue. Products with order history will be archived to preserve past orders.
          </p>
          {error ? <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{error}</p> : null}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmOpen(false)} disabled={pending} className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              Cancel
            </button>
            <button type="button" onClick={handleDelete} disabled={pending} className="min-h-9 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60">
              {pending ? "Removing…" : "Confirm delete"}
            </button>
          </div>
        </div>
      ) : null}
      {error && !confirmOpen ? <p role="alert" className="max-w-xs text-xs text-rose-700">{error}</p> : null}
      {success ? <p role="status" className="max-w-xs text-xs text-emerald-700">Product removed from the active catalogue.</p> : null}
    </div>
  );
}
