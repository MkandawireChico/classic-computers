"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { deleteAddressAction } from "./actions";

export function DeleteAddressButton({ addressId }: { addressId: string }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div aria-busy={isPending} className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (!window.confirm("Delete this saved address? This cannot be undone.")) return;
          if (isPending) return;
          setError(null);
          setIsPending(true);
          void (async () => {
            try {
              const result = await deleteAddressAction(addressId);
              if (!result.success) {
                setError(result.error);
                return;
              }
              router.refresh();
            } catch {
              setError("We couldn't delete this address. Check your connection and try again.");
            } finally {
              setIsPending(false);
            }
          })();
        }}
        className="inline-flex min-h-11 items-center rounded-lg border border-surface-border bg-white px-3 text-sm font-semibold text-navy-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
      >
        {isPending ? "Deleting..." : "Delete"}
      </button>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger" className="text-xs">{error}</Alert></div> : null}
    </div>
  );
}
