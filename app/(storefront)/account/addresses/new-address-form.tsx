"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { MalawiLocationSelect } from "@/components/forms/malawi-location-select";
import { createAddressAction } from "./actions";

export function NewAddressForm() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  async function handleSubmit(formData: FormData) {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      const result = await createAddressAction(formData);
      if (result.success) {
        setOpen(false);
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch {
      setError("We couldn't save this address. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" aria-expanded={open} aria-controls={open ? "new-address-form" : undefined} onClick={() => setOpen(true)}>
        Add address
      </Button>
    );
  }

  return (
    <form id="new-address-form" action={handleSubmit} aria-busy={isPending} className="mt-4 max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">\n      <header><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Account addresses</p><h3 className="mt-1 text-lg font-bold text-navy-950">Add a delivery address</h3><p className="mt-1 text-sm leading-6 text-slate-600">Choose your district or city, then enter the street, area or delivery point. Malawi is the default location.</p></header>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      <fieldset disabled={isPending} className="cc-form-section space-y-6 disabled:opacity-70">
      {/* Address Details */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><h3 className="text-base font-bold tracking-tight text-navy-950">Address details</h3><p className="mt-1 text-sm text-slate-500">Select your district or city, then provide your specific area and street details.</p></div>
        <div className="space-y-1">
          <label htmlFor="label" className="cc-form-label">
            Label (optional)
          </label>
          <input
            id="label"
            name="label"
            placeholder="Home, Office…"
            autoComplete="off"
            maxLength={50}
            className="cc-form-control"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="line1" className="text-sm font-medium text-navy-700">
            Address line 1
          </label>
          <input
            id="line1"
            name="line1"
            required
            autoComplete="address-line1"
            maxLength={200}
            className="cc-form-control"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="line2" className="text-sm font-medium text-navy-700">
            Address line 2 (optional)
          </label>
          <input
            id="line2"
            name="line2"
            autoComplete="address-line2"
            maxLength={200}
            className="cc-form-control"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="city" className="text-sm font-medium text-navy-700">
            District / city
          </label>
          <MalawiLocationSelect id="city" name="city" required autoComplete="address-level2" />
        </div>
      </div>

      {/* Options */}
      <div className="space-y-4 border-t border-slate-100 pt-5">
        <label className="flex items-center gap-3 text-sm text-navy-700 cursor-pointer">
          <input type="checkbox" name="isDefault" className="h-4 w-4 rounded border-surface-border text-brand-500 focus:ring-brand-500" />
          Set as default address
        </label>
      </div>

      {/* Actions */}
      <div className="cc-form-submit-bar flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="submit" isLoading={isPending} disabled={isPending} className="min-h-11 flex-1">
          Save address
        </Button>
        <Button type="button" variant="outline" disabled={isPending} onClick={() => setOpen(false)} className="flex-1">
          Cancel
        </Button>
      </div>
      </fieldset>
    </form>
  );
}
