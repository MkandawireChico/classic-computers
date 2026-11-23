"use client";
import { useState, useTransition } from "react";
import { updateNotificationPreference } from "@/app/admin/notifications-actions";

const groups = [
  { key: "procurement_approvals", title: "Procurement approvals", description: "Purchase orders and annual budgets waiting for your decision." },
  { key: "procurement_budget", title: "Budget controls", description: "Monthly allocation thresholds and procurement budget warnings." },
  { key: "supplier_deliveries", title: "Supplier deliveries", description: "Upcoming and overdue purchase order deliveries." },
  { key: "supplier_contracts", title: "Supplier contracts", description: "Contract renewal windows and expiry alerts." },
  { key: "supplier_compliance", title: "Supplier compliance", description: "Verified compliance evidence approaching expiry or expired." },
  { key: "customer_orders", title: "Customer orders", description: "Order activity and customer transaction notifications." },
  { key: "system", title: "Other notifications", description: "Notifications outside the categories listed above." },
] as const;

export function NotificationPreferencesManager({ initial }: { initial: Record<string, boolean> }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(key: string, enabled: boolean) {
    setValues(current => ({ ...current, [key]: enabled }));
    setError(null);
    setSaved(null);
    startTransition(async () => {
      const result = await updateNotificationPreference(key, enabled);
      if (!result.success) {
        setValues(current => ({ ...current, [key]: !enabled }));
        setError(result.error);
      } else {
        setSaved("Notification preferences saved.");
      }
    });
  }

  return <section className="overflow-hidden rounded-2xl border border-surface-border bg-white">
    <div className="border-b border-surface-border p-4"><h2 className="font-bold text-navy-950">Notification categories</h2><p className="mt-1 text-sm text-slate-500">Choose which categories appear in your admin notification bell. Your choices do not change notifications for other staff.</p></div>
    {error ? <p role="alert" className="border-b border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    {saved ? <p role="status" aria-live="polite" className="border-b border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{saved}</p> : null}
    <div className="divide-y divide-surface-border">{groups.map(group => <label key={group.key} className="flex cursor-pointer items-start justify-between gap-4 p-4">
      <span><span className="block text-sm font-semibold text-navy-950">{group.title}</span><span className="mt-1 block text-xs text-slate-500">{group.description}</span></span>
      <input type="checkbox" checked={values[group.key] !== false} disabled={pending} onChange={event => change(group.key, event.target.checked)} className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-50" />
    </label>)}</div>
  </section>;
}
