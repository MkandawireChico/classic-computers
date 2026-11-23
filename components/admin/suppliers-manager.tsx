"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSupplierAction, setSupplierActiveAction } from "@/app/admin/suppliers/actions";
import type { SupplierRecord } from "@/lib/data/admin/suppliers";

type Draft = Omit<SupplierRecord, "id" | "created_at" | "updated_at">;

const emptyDraft: Draft = {
  name: "", contact_name: "", email: "", phone: "", tax_reference: "",
  address: "", notes: "", is_active: true,
};

const fieldClass = "min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-navy-950 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:bg-slate-50 disabled:opacity-60";

export function SuppliersManager({ suppliers, canWrite }: { suppliers: SupplierRecord[]; canWrite: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SupplierRecord | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => [s.name, s.contact_name, s.email, s.phone, s.tax_reference]
      .some((v) => v?.toLowerCase().includes(q)));
  }, [suppliers, query]);

  function startCreate() {
    setSelected(null);
    setDraft(emptyDraft);
    setError(null);
    setNotice(null);
    setIsOpen(true);
  }

  function startEdit(supplier: SupplierRecord) {
    setSelected(supplier);
    setDraft({
      name: supplier.name,
      contact_name: supplier.contact_name ?? "",
      email: supplier.email ?? "",
      phone: supplier.phone ?? "",
      tax_reference: supplier.tax_reference ?? "",
      address: supplier.address ?? "",
      notes: supplier.notes ?? "",
      is_active: supplier.is_active,
    });
    setError(null);
    setNotice(null);
    setIsOpen(true);
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await saveSupplierAction({ ...draft, id: selected?.id });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setIsOpen(false);
      setNotice(selected ? "Supplier details updated." : "Supplier added.");
      router.refresh();
    });
  }

  function toggleStatus(supplier: SupplierRecord) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await setSupplierActiveAction({ id: supplier.id, isActive: !supplier.is_active });
      if (!result.success) setError(result.error);
      else {
        setNotice(supplier.is_active ? "Supplier deactivated. Existing receipt history is preserved." : "Supplier reactivated.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div> : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search suppliers</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search supplier, contact, email or phone…" className={fieldClass} />
        </label>
        {canWrite ? <button type="button" onClick={startCreate} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">Add supplier <span aria-hidden="true" className="ml-2">+</span></button> : null}
      </div>

      {isOpen && canWrite ? (
        <form onSubmit={submit} className="rounded-2xl border border-brand-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div><h2 className="text-lg font-bold text-navy-950">{selected ? "Edit supplier" : "Add supplier"}</h2><p className="mt-1 text-sm text-slate-500">Record the supplier details used on goods-received notes.</p></div>
            <button type="button" onClick={() => setIsOpen(false)} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Close</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-semibold text-navy-900">Supplier name <span className="text-rose-600">*</span></span><input required maxLength={160} value={draft.name} onChange={(e) => update("name", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5"><span className="text-sm font-semibold text-navy-900">Contact person</span><input maxLength={160} value={draft.contact_name ?? ""} onChange={(e) => update("contact_name", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5"><span className="text-sm font-semibold text-navy-900">Email</span><input type="email" maxLength={254} value={draft.email ?? ""} onChange={(e) => update("email", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5"><span className="text-sm font-semibold text-navy-900">Phone</span><input maxLength={40} value={draft.phone ?? ""} onChange={(e) => update("phone", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5"><span className="text-sm font-semibold text-navy-900">Tax reference</span><input maxLength={80} value={draft.tax_reference ?? ""} onChange={(e) => update("tax_reference", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-semibold text-navy-900">Address</span><textarea rows={2} maxLength={500} value={draft.address ?? ""} onChange={(e) => update("address", e.target.value)} className={fieldClass} /></label>
            <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-semibold text-navy-900">Internal notes</span><textarea rows={3} maxLength={1000} value={draft.notes ?? ""} onChange={(e) => update("notes", e.target.value)} className={fieldClass} /></label>
          </div>
          {error ? <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p> : null}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={isPending} onClick={() => setIsOpen(false)} className="min-h-11 rounded-xl border border-surface-border px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isPending} className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60">{isPending ? "Saving…" : selected ? "Save changes" : "Create supplier"}</button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-surface-border px-4 py-3"><h2 className="text-sm font-bold text-navy-950">Supplier directory</h2><span className="text-xs text-slate-500">{filtered.length} of {suppliers.length} suppliers</span></div>
        {filtered.length === 0 ? (
          <div className="p-8 text-center"><p className="font-semibold text-navy-900">{suppliers.length === 0 ? "No suppliers recorded yet." : "No suppliers match your search."}</p><p className="mt-1 text-sm text-slate-500">{suppliers.length === 0 ? "Add a supplier before recording a delivery." : "Try a different name, contact or phone number."}</p></div>
        ) : (
          <div className="divide-y divide-surface-border">
            {filtered.map((supplier) => (
              <div key={supplier.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-navy-950">{supplier.name}</h3><span className={"rounded-full px-2.5 py-1 text-[11px] font-bold " + (supplier.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{supplier.is_active ? "Active" : "Inactive"}</span></div>
                  <p className="mt-1 text-sm text-slate-600">{supplier.contact_name || "No contact person"}{supplier.email ? " · " + supplier.email : ""}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{supplier.phone || "No phone recorded"}{supplier.tax_reference ? " · Tax ref: " + supplier.tax_reference : ""}</p>
                  {(supplier.address || supplier.notes) ? (
                    <details className="mt-2 text-xs text-slate-600">
                      <summary className="w-fit cursor-pointer font-semibold text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">View supplier details</summary>
                      {supplier.address ? <p className="mt-2 whitespace-pre-line"><span className="font-semibold text-slate-700">Address:</span> {supplier.address}</p> : null}
                      {supplier.notes ? <p className="mt-1 whitespace-pre-line"><span className="font-semibold text-slate-700">Notes:</span> {supplier.notes}</p> : null}
                    </details>
                  ) : null}
                </div>
                {canWrite ? <div className="flex shrink-0 gap-2"><button type="button" onClick={() => startEdit(supplier)} className="min-h-10 rounded-lg border border-surface-border px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Edit</button><button type="button" disabled={isPending} onClick={() => toggleStatus(supplier)} className="min-h-10 rounded-lg border border-surface-border px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50">{supplier.is_active ? "Deactivate" : "Reactivate"}</button></div> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
