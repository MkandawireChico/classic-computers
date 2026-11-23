"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AddressRecord } from "@/lib/services/addresses";
import { updateAddressAction } from "./actions";

export function EditAddressForm({ address }: { address: AddressRecord }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      const result = await updateAddressAction(formData);
      if (result.success) {
        setIsOpen(false);
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch {
      setError("We couldn't update this address. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  if (!isOpen) {
    return <Button type="button" variant="outline" size="sm" className="min-h-11 rounded-lg" aria-expanded={isOpen} aria-controls={isOpen ? `edit-address-${address.id}` : undefined} onClick={() => setIsOpen(true)}>Edit</Button>;
  }

  return (
    <form id={`edit-address-${address.id}`} action={handleSubmit} aria-busy={isPending} className="mt-4 grid gap-4 border-t border-surface-border pt-4 sm:grid-cols-2">
      {error ? <div className="sm:col-span-2" role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}
      <fieldset disabled={isPending} className="grid gap-4 disabled:opacity-70 sm:col-span-2 sm:grid-cols-2">
      <input type="hidden" name="id" value={address.id} />
      <label htmlFor={`address-label-${address.id}`} className="space-y-1 text-sm font-semibold text-navy-700">Label
        <input id={`address-label-${address.id}`} name="label" defaultValue={address.label ?? ""} maxLength={50} autoComplete="off" className="mt-1 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm font-normal text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </label>
      <label htmlFor={`address-city-${address.id}`} className="space-y-1 text-sm font-semibold text-navy-700">City
        <input id={`address-city-${address.id}`} name="city" defaultValue={address.city} required maxLength={100} autoComplete="address-level2" className="mt-1 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm font-normal text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </label>
      <label htmlFor={`address-line1-${address.id}`} className="space-y-1 text-sm font-semibold text-navy-700 sm:col-span-2">Address line 1
        <input id={`address-line1-${address.id}`} name="line1" defaultValue={address.line1} required maxLength={200} autoComplete="address-line1" className="mt-1 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm font-normal text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </label>
      <label htmlFor={`address-line2-${address.id}`} className="space-y-1 text-sm font-semibold text-navy-700 sm:col-span-2">Address line 2
        <input id={`address-line2-${address.id}`} name="line2" defaultValue={address.line2 ?? ""} maxLength={200} autoComplete="address-line2" className="mt-1 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm font-normal text-navy-950 outline-none transition focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500/30" />
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm text-navy-700 sm:col-span-2">
        <input type="checkbox" name="isDefault" defaultChecked={address.is_default} className="h-4 w-4 rounded border-surface-border text-brand-700 focus-visible:ring-brand-500" />
        Use as my default address
      </label>
      <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row">
        <Button type="submit" isLoading={isPending} disabled={isPending} className="min-h-11 rounded-lg">Save changes</Button>
        <Button type="button" variant="outline" disabled={isPending} className="min-h-11 rounded-lg" onClick={() => { setError(null); setIsOpen(false); }}>Cancel</Button>
      </div>
      </fieldset>
    </form>
  );
}