"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toggleCompareAction } from "@/app/(storefront)/compare/actions";

export function CompareToggle({ productId, isComparing = false, compact = false }: { productId: string; isComparing?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState(isComparing);
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const cookie = document.cookie.split(";").map((entry) => entry.trim()).find((entry) => entry.startsWith("cc_compare="));
    const ids = cookie ? decodeURIComponent(cookie.slice("cc_compare=".length)).split(",") : [];
    setSelected(ids.includes(productId) || isComparing);
  }, [productId, isComparing]);

  async function handleToggle() {
    if (isPending) return;
    setIsPending(true);
    setMessage(null);
    try {
      const result = await toggleCompareAction(productId);
      if (result.limitReached) {
        setMessage("You can compare up to 4 products. Remove one from your comparison first.");
        return;
      }
      setSelected(result.ids.includes(productId));
      window.dispatchEvent(new Event("cc:compare-updated"));
      router.refresh();
    } catch {
      setMessage("Unable to update your comparison. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void handleToggle();
        }}
        disabled={isPending}
        aria-pressed={selected}
        aria-label={selected ? "Remove from compare" : "Add to compare"}
        className={`inline-flex items-center justify-center rounded-full border py-1 font-medium shadow-sm backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:opacity-50 ${compact ? "min-h-10 px-2.5 text-[10px]" : "min-h-11 px-3 text-[11px]"} ${
          selected
            ? "border-brand-500 bg-brand-500 text-white"
            : "border-surface-border bg-surface/90 text-gray-600 hover:bg-surface"
        }`}
      >
        {isPending ? "Saving…" : selected ? "Added ✓" : "Compare"}
      </button>
      {message ? <span role="alert" aria-live="assertive" className="max-w-48 text-[11px] leading-4 text-red-700">{message}</span> : null}
    </div>
  );
}
