"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  completeOrderPackingAction,
  saveOrderFulfilmentItemCheckAction,
} from "@/app/admin/orders/actions";

type Item = { id: string; product_name_snapshot: string; sku_snapshot: string; quantity: number };
type Check = { order_item_id: string; picked: boolean; inspected: boolean; updated_by: string | null; updated_at: string; picked_by: string | null; picked_by_name: string | null; picked_at: string | null; inspected_by: string | null; inspected_by_name: string | null; inspected_at: string | null };
type Task = { status: string; picked_by: string | null; picked_by_name: string | null; picked_at: string | null; packed_by: string | null; packed_by_name: string | null; packed_at: string | null; checks: Check[] };

export function OrderPhysicalFulfilment({
  orderId, items, initial,
}: { orderId: string; items: Item[]; initial: Task }) {
  const router = useRouter();
  const [checks, setChecks] = useState(() => new Map<string, Omit<Check, "order_item_id">>(initial.checks.map((check) => [check.order_item_id, { picked: check.picked, inspected: check.inspected, updated_by: check.updated_by, updated_at: check.updated_at, picked_by: check.picked_by, picked_by_name: check.picked_by_name, picked_at: check.picked_at, inspected_by: check.inspected_by, inspected_by_name: check.inspected_by_name, inspected_at: check.inspected_at }] as const)));
  useEffect(() => {
    setChecks(new Map(initial.checks.map((check) => [check.order_item_id, {
      picked: check.picked, inspected: check.inspected, updated_by: check.updated_by,
      updated_at: check.updated_at, picked_by: check.picked_by, picked_by_name: check.picked_by_name, picked_at: check.picked_at,
      inspected_by: check.inspected_by, inspected_by_name: check.inspected_by_name, inspected_at: check.inspected_at,
    }] as const)));
  }, [initial.checks]);
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [packing, setPacking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const packed = initial.status === "packed";
  const allReady = items.length > 0 && items.every((item) => {
    const check = checks.get(item.id);
    return check?.picked && check?.inspected;
  });
  const pickedCount = useMemo(() => items.filter((item) => checks.get(item.id)?.picked).length, [items, checks]);
  const inspectedCount = useMemo(() => items.filter((item) => checks.get(item.id)?.inspected).length, [items, checks]);

  async function updateItem(itemId: string, field: "picked" | "inspected", value: boolean) {
    if (packed || pendingItem) return;
    const previous = checks.get(itemId) ?? { picked: false, inspected: false, updated_by: null, updated_at: "", picked_by: null, picked_by_name: null, picked_at: null, inspected_by: null, inspected_by_name: null, inspected_at: null };
    const next = { ...previous, [field]: value, ...(field === "picked" && !value ? { inspected: false } : {}) };
    setChecks((current) => new Map(current).set(itemId, next));
    setPendingItem(itemId);
    setError(null);
    setSaved(false);
    try {
      const result = await saveOrderFulfilmentItemCheckAction({
        orderItemId: itemId, picked: next.picked, inspected: next.inspected,
      });
      if (!result.success) {
        setChecks((current) => new Map(current).set(itemId, previous));
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setChecks((current) => new Map(current).set(itemId, previous));
      setError("Could not save this item check. Refresh and try again.");
    } finally {
      setPendingItem(null);
    }
  }

  async function markPacked() {
    if (!allReady || packed || packing) return;
    setPacking(true);
    setError(null);
    setSaved(false);
    try {
      const result = await completeOrderPackingAction(orderId);
      if (!result.success) { setError(result.error); return; }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Could not mark this order as packed. Refresh and try again.");
    } finally {
      setPacking(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-950">Physical picking and packing</h2>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-600">Confirm each physical order line has been picked and inspected. This checklist is separate from the stock deduction recorded at checkout.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${packed ? "bg-emerald-100 text-emerald-800" : initial.status === "picking" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"}`}>
          {packed ? "Packed" : initial.status === "picking" ? "Picking in progress" : "Not started"}
        </span>
      </div>

      {error ? <div className="mt-4" role="alert"><Alert variant="danger">{error}</Alert></div> : null}
      {saved ? <div className="mt-4" role="status"><Alert variant="success">Fulfilment checklist saved.</Alert></div> : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Picked lines</p><p className="mt-1 text-lg font-extrabold text-slate-950">{pickedCount}/{items.length}</p></div>
        <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Inspected lines</p><p className="mt-1 text-lg font-extrabold text-slate-950">{inspectedCount}/{items.length}</p></div>
        <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Packing</p><p className="mt-1 text-lg font-extrabold text-slate-950">{packed ? "Complete" : allReady ? "Ready to pack" : "Awaiting checks"}</p></div>
      </div>

      <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
        {items.map((item) => {
          const check = checks.get(item.id);
          return (
            <div key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold text-slate-900">{item.product_name_snapshot}</p>
                <p className="mt-1 text-xs text-slate-500">SKU: {item.sku_snapshot} · Quantity: {item.quantity}</p>
                {check?.picked_by ? <p className="mt-1 text-xs text-slate-500">Picked by {check.picked_by_name ?? `staff account ${check.picked_by.slice(0, 8)}`}{check.picked_at ? ` · ${new Date(check.picked_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : ""}</p> : null}
                {check?.inspected_by ? <p className="mt-1 text-xs text-slate-500">Inspected by {check.inspected_by_name ?? `staff account ${check.inspected_by.slice(0, 8)}`}{check.inspected_at ? ` · ${new Date(check.inspected_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : ""}</p> : null}
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" checked={Boolean(check?.picked)} disabled={packed || pendingItem === item.id} onChange={(event) => void updateItem(item.id, "picked", event.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                  Picked
                </label>
                <label className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" checked={Boolean(check?.inspected)} disabled={packed || pendingItem === item.id || !check?.picked} onChange={(event) => void updateItem(item.id, "inspected", event.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                  Inspected
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {packed ? (
        <div className="mt-4 space-y-1 text-sm text-slate-600">
          <p>Picked by: {initial.picked_by_name ?? (initial.picked_by ? `staff account ${initial.picked_by.slice(0, 8)}` : "Recorded")}{initial.picked_at ? ` · ${new Date(initial.picked_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : ""}</p>
          <p>Packed by: {initial.packed_by_name ?? (initial.packed_by ? `staff account ${initial.packed_by.slice(0, 8)}` : "Recorded")}{initial.packed_at ? ` · ${new Date(initial.packed_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}` : ""}</p>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Packing is only enabled after every order line is picked and inspected.</p>
          <Button type="button" onClick={markPacked} disabled={!allReady || packing}>
            {packing ? "Saving..." : "Mark parcel packed"}
          </Button>
        </div>
      )}
    </section>
  );
}
