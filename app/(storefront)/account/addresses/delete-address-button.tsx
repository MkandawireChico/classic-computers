"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { deleteAddressAction } from "./actions";

export function DeleteAddressButton({ addressId }: { addressId: string }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div aria-busy={isPending} className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (isPending) return;
          setError(null);
          setConfirmDelete(true);
        }}
        className="inline-flex min-h-11 items-center rounded-lg border border-surface-border bg-white px-3 text-sm font-semibold text-navy-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
      >
        {isPending ? "Deleting..." : "Delete"}
      </button>
      {confirmDelete ? (
        <div className="w-full rounded-2xl border border-rose-200 bg-rose-50/70 p-4" role="group" aria-label="Confirm address deletion">
          <p className="text-sm font-bold text-rose-950">Delete this saved address?</p>
          <p className="mt-1 text-xs leading-5 text-rose-900">This action cannot be undone. Orders already placed keep their recorded delivery address.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={isPending} onClick={() => setConfirmDelete(false)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Keep address</button>
            <button type="button" disabled={isPending} onClick={() => {
              setError(null);
              setIsPending(true);
              void (async () => {
                try {
                  const result = await deleteAddressAction(addressId);
                  if (!result.success) {
                    setError(result.error);
                    return;
                  }
                  setConfirmDelete(false);
                  router.refresh();
                } catch {
                  setError("We couldn't delete this address. Check your connection and try again.");
                } finally {
                  setIsPending(false);
                }
              })();
            }} className="min-h-10 rounded-lg border border-rose-700 bg-rose-700 px-3 text-sm font-semibold text-white hover:bg-rose-800">Confirm deletion</button>
          </div>
        </div>
      ) : null}
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger" className="text-xs">{error}</Alert></div> : null}
    </div>
  );
}
