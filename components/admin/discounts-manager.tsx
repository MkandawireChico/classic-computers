"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { formatMoney } from "@/lib/format/money";
import { createDiscountAction, toggleDiscountActiveAction } from "@/app/admin/discounts/actions";
import type { AdminDiscount, DiscountProductOption } from "@/lib/services/admin/discounts";

const emptyForm = {
  name: "",
  type: "percentage" as "percentage" | "fixed",
  value: 10,
  scope: "all" as "all" | "category" | "product" | "student" | "campaign",
  minQuantity: "",
  minOrderTotal: "",
  maxDiscountAmount: "",
  startsAt: "",
  endsAt: "",
  productIds: [] as string[],
};

export function DiscountsManager({ discounts, products }: { discounts: AdminDiscount[]; products: DiscountProductOption[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyForm);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createDiscountAction({
        name: form.name,
        type: form.type,
        value: form.value,
        scope: form.scope,
        minQuantity: form.minQuantity ? Number(form.minQuantity) : null,
        minOrderTotal: form.minOrderTotal ? Number(form.minOrderTotal) : null,
        maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
        startsAt: form.startsAt || null,
        endsAt: form.endsAt || null,
        productIds: form.scope === "student" ? form.productIds : undefined,
        isActive: true,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setForm(emptyForm);
      setShowNew(false);
      router.refresh();
    });
  }

  function handleToggle(id: string, next: boolean) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await toggleDiscountActiveAction(id, next);
      if (!result.success) setError(result.error);
      else setNotice(next ? "Discount activated." : "Discount deactivated.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <div className="overflow-x-auto rounded-card border border-surface-border">
        <table aria-label="Discount rules" className="w-full min-w-[700px] text-sm">
          <thead className="bg-surface-muted text-left text-xs uppercase text-slate-500">
            <tr>
              <th scope="col" className="p-3">Name</th>
              <th scope="col" className="p-3">Type</th>
              <th scope="col" className="p-3">Scope</th>
              <th scope="col" className="p-3">Conditions</th>
              <th scope="col" className="p-3">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {discounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  No discounts yet.
                </td>
              </tr>
            ) : (
              discounts.map((d) => (
                <tr key={d.id}>
                  <td className="p-3 font-medium text-navy-950">{d.name}</td>
                  <td className="p-3 text-slate-600">
                    {d.type === "percentage" ? `${d.value}%` : formatMoney(d.value)}
                  </td>
                  <td className="p-3">
                    <div>
                      <Badge variant="neutral">{d.scope}</Badge>
                      {d.scope === "student" && d.product_names.length > 0 ? (
                        <p className="mt-1 text-xs text-slate-500">{d.product_names.join(", ")}</p>
                      ) : null}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-slate-500">
                    {d.min_quantity ? `min qty ${d.min_quantity} · ` : ""}
                    {d.min_order_total ? `min order ${formatMoney(d.min_order_total)} · ` : ""}
                    {d.max_discount_amount ? `cap ${formatMoney(d.max_discount_amount)}` : ""}
                    {!d.min_quantity && !d.min_order_total && !d.max_discount_amount ? "none" : ""}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggle(d.id, !d.is_active)}
                      aria-label={`${d.is_active ? "Deactivate" : "Activate"} discount ${d.name}`}
                      aria-pressed={d.is_active}
                      className={`min-h-11 rounded-full px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50 ${
                        d.is_active ? "bg-emerald-50 text-emerald-800" : "bg-surface-muted text-slate-500"
                      }`}
                    >
                      {d.is_active ? "Active" : "Inactive"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showNew ? (
        <form onSubmit={handleCreate} className="cc-form-section max-w-3xl space-y-5">
          <div className="space-y-1">
            <label className="cc-form-label">Name</label>
            <input
              required
              disabled={isPending}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="cc-form-control"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Type</label>
              <select
                disabled={isPending}
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as "percentage" | "fixed" }))}
                className="cc-form-control"
              >
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Value</label>
              <input
                required
                disabled={isPending}
                min="0"
                type="number"
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: Number(e.target.value) }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-navy-800">Scope</label>
            <select
              disabled={isPending}
              value={form.scope}
              onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value as any }))}
              className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
            >
              <option value="all">All products</option>
              <option value="category">Specific category (assign after creating)</option>
              <option value="product">Specific product (assign after creating)</option>
              <option value="student">Student</option>
              <option value="campaign">Campaign</option>
            </select>
          </div>
          {form.scope === "student" ? (
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-navy-800">Eligible products</legend>
              {products.length === 0 ? (
                <p className="text-xs text-slate-500">No published products are available for student offers.</p>
              ) : (
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-card border border-surface-border bg-surface-muted p-2">
                  {products.map((product) => (
                    <label key={product.id} className="flex items-center gap-2 py-1 text-sm text-navy-800">
                      <input
                        type="checkbox"
                        disabled={isPending}
                        checked={form.productIds.includes(product.id)}
                        onChange={(event) => setForm((current) => ({
                          ...current,
                          productIds: event.target.checked
                            ? [...current.productIds, product.id]
                            : current.productIds.filter((productId) => productId !== product.id),
                        }))}
                      />
                      <span>{product.name} <span className="text-xs text-slate-500">({product.sku})</span></span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Min quantity</label>
              <input
                disabled={isPending}
                type="number"
                value={form.minQuantity}
                onChange={(e) => setForm((f) => ({ ...f, minQuantity: e.target.value }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Min order total</label>
              <input
                disabled={isPending}
                type="number"
                value={form.minOrderTotal}
                onChange={(e) => setForm((f) => ({ ...f, minOrderTotal: e.target.value }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Max discount</label>
              <input
                disabled={isPending}
                type="number"
                value={form.maxDiscountAmount}
                onChange={(e) => setForm((f) => ({ ...f, maxDiscountAmount: e.target.value }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Starts</label>
              <input
                disabled={isPending}
                type="date"
                value={form.startsAt}
                onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-navy-800">Ends</label>
              <input
                disabled={isPending}
                type="date"
                value={form.endsAt}
                onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
                className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
          </div>
          <div className="cc-form-submit-bar flex flex-col gap-2 border-t border-surface-border pt-4 sm:flex-row">
            <Button type="submit" disabled={isPending || !form.name.trim() || form.value <= 0} isLoading={isPending} className="min-h-12">
              Create discount
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={() => setShowNew(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="outline" disabled={isPending} onClick={() => setShowNew(true)}>
          New discount
        </Button>
      )}
    </div>
  );
}
