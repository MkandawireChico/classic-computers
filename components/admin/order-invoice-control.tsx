"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { issueOrderInvoiceAction } from "@/app/admin/orders/actions";

export function OrderInvoiceControl({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function issueInvoice() {
    if (pending) return;
    setPending(true); setError(null); setSuccess(null);
    try {
      const result = await issueOrderInvoiceAction({ orderId });
      if (!result.success) { setError(result.error); return; }
      setSuccess(`Invoice #${result.documentNumber} is issued and available in the customer's account.`);
      router.refresh();
    } catch { setError("Could not issue the order invoice. Refresh and try again."); }
    finally { setPending(false); }
  }

  return (
    <div className="space-y-3">
      <Button type="button" isLoading={pending} disabled={pending} onClick={issueInvoice}>Issue order invoice</Button>
      {success ? <p role="status" aria-live="polite" className="text-sm text-emerald-700">{success}</p> : null}
      {error ? <p role="alert" aria-live="assertive" className="text-sm text-rose-700">{error}</p> : null}
      <p className="text-xs leading-5 text-slate-500">Creates one itemised invoice from the original order. Repeated requests return the existing invoice.</p>
    </div>
  );
}
