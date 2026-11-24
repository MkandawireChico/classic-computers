"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { saveProductSpecificationsAction } from "@/app/admin/products/actions";
import type { AdminProductDetail } from "@/lib/data/admin/products";

interface SpecDef {
  id: string;
  key: string;
  label: string;
  data_type: string;
  unit: string | null;
  display_order: number;
}

type SpecValue = {
  productId: string;
  variantId: string | null;
  specDefinitionId: string;
  value: string;
};

function fieldKey(variantId: string | null, definitionId: string) {
  return `${variantId ?? "product"}:${definitionId}`;
}

export function SpecificationsManager({
  product,
  specDefinitions,
}: {
  product: AdminProductDetail;
  specDefinitions: SpecDef[];
}) {
  const initialValues = useMemo(() => {
    const values: Record<string, string> = {};
    for (const spec of product.specifications) {
      values[fieldKey(spec.variant_id, spec.spec_definition_id)] = spec.value;
    }
    return values;
  }, [product.specifications]);
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const groups = [
    { id: null, title: "General product specifications", description: "Shared details which apply to every configuration." },
    ...product.variants.map((variant) => ({
      id: variant.id,
      title: variant.name,
      description: `Configuration-specific details for SKU ${variant.sku}.`,
    })),
  ];

  const hasUnsavedChanges = groups.some((group) =>
    specDefinitions.some((definition) => {
      const key = fieldKey(group.id, definition.id);
      return (values[key] ?? "") !== (initialValues[key] ?? "");
    }),
  );

  function getCurrentValue(variantId: string | null, definitionId: string) {
    return values[fieldKey(variantId, definitionId)] ?? "";
  }

  function setFieldValue(variantId: string | null, definitionId: string, value: string) {
    setValues((current) => ({ ...current, [fieldKey(variantId, definitionId)]: value }));
    setSaveMessage(null);
    setSaveError(null);
  }

  const sharedValuesToCopy = specDefinitions.filter((definition) => {
    const sharedValue = getCurrentValue(null, definition.id).trim();
    if (!sharedValue) return false;
    return product.variants.some((variant) => !getCurrentValue(variant.id, definition.id).trim());
  });

  function copySharedValuesToEmptyVariants() {
    if (isSaving || sharedValuesToCopy.length === 0) return;
    setValues((current) => {
      const next = { ...current };
      for (const variant of product.variants) {
        for (const definition of specDefinitions) {
          const source = (current[fieldKey(null, definition.id)] ?? "").trim();
          const targetKey = fieldKey(variant.id, definition.id);
          const target = (current[targetKey] ?? "").trim();
          if (source && !target) next[targetKey] = source;
        }
      }
      return next;
    });
    setSaveMessage(null);
    setSaveError(null);
  }

  async function handleSave() {
    if (isSaving) return;
    const saveValues: SpecValue[] = [];
    const cleared: Array<{ productId: string; variantId: string | null; specDefinitionId: string }> = [];

    for (const group of groups) {
      for (const definition of specDefinitions) {
        const value = getCurrentValue(group.id, definition.id).trim();
        const existing = product.specifications.some(
          (spec) => spec.variant_id === group.id && spec.spec_definition_id === definition.id,
        );
        if (value) {
          saveValues.push({
            productId: product.id,
            variantId: group.id,
            specDefinitionId: definition.id,
            value,
          });
        } else if (existing) {
          cleared.push({ productId: product.id, variantId: group.id, specDefinitionId: definition.id });
        }
      }
    }

    setSaveError(null);
    setSaveMessage(null);
    setIsSaving(true);
    try {
      const result = await saveProductSpecificationsAction({
        productId: product.id,
        values: saveValues,
        cleared,
      });
      if (!result.success) {
        setSaveError(result.error);
        return;
      }
      setSaveMessage(`Saved ${result.data.savedCount} specification value(s) and removed ${result.data.deletedCount} cleared value(s).`);
    } catch {
      setSaveError("Specifications could not be saved. Check your connection and try again.");
    } finally {
      setIsSaving(false);
    }
  }

  if (specDefinitions.length === 0) {
    return (
      <Alert variant="warning">
        No specification fields are configured for this product type. Add definitions to the specification_definitions table before entering product specifications.
      </Alert>
    );
  }

  return (
    <div aria-busy={isSaving} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-800">Manage shared and configuration-specific details</p>
          <p className="mt-1 text-xs text-slate-500">Save all sections together. Leave a field blank to remove its saved value.</p>
          <p role="status" aria-live="polite" className={hasUnsavedChanges ? "mt-2 text-xs font-semibold text-amber-700" : "mt-2 text-xs text-emerald-700"}>
            {hasUnsavedChanges ? "Unsaved changes" : "All specification changes saved"}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{specDefinitions.length} fields · {groups.length} sections</span>
      </div>

      {saveError ? <div role="alert" aria-live="assertive"><Alert variant="danger">{saveError}</Alert></div> : null}
      {saveMessage ? <div role="status" aria-live="polite"><Alert variant="success">{saveMessage}</Alert></div> : null}

      {product.variants.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-brand-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-navy-950">Reuse shared specifications</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Copy shared values into blank fields across all configurations. Existing configuration-specific values stay unchanged.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={copySharedValuesToEmptyVariants}
            disabled={isSaving || sharedValuesToCopy.length === 0}
          >
            Copy to empty fields
          </Button>
        </div>
      ) : null}

      {groups.map((group) => {
        const completedCount = specDefinitions.filter(
          (definition) => getCurrentValue(group.id, definition.id).trim().length > 0,
        ).length;
        return (
          <details
            key={group.id ?? "product"}
            open={group.id === null}
            className="group rounded-2xl border border-slate-200 bg-white"
          >
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-2xl p-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:p-5 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-transform group-open:rotate-90" aria-hidden="true">
                  ›
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-navy-950">{group.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{group.description}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {group.id === null ? "Shared" : "Variant"}
                </span>
                <span className={completedCount === specDefinitions.length ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700" : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"}>
                  {completedCount}/{specDefinitions.length} filled
                </span>
              </div>
            </summary>
            <div className="border-t border-slate-100 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {specDefinitions.map((definition) => {
                  const inputId = `product-spec-${group.id ?? "shared"}-${definition.id}`;
                  const value = getCurrentValue(group.id, definition.id);
                  return (
                    <div key={definition.id} className="min-w-0 space-y-1.5">
                      <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700">
                        {definition.label}
                        {definition.unit ? <span className="ml-1 font-normal text-slate-400">({definition.unit})</span> : null}
                      </label>
                      <input
                        id={inputId}
                        type={definition.data_type === "number" ? "number" : "text"}
                        step={definition.data_type === "number" ? "any" : undefined}
                        value={value}
                        onChange={(event) => setFieldValue(group.id, definition.id, event.target.value)}
                        disabled={isSaving}
                        placeholder={definition.data_type === "boolean" ? "e.g. Yes or No" : `Enter ${definition.label.toLowerCase()}`}
                        className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-navy-900 outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </details>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
        <p className="text-xs text-slate-500">One save updates shared and variant specifications. Your entries stay in place if saving fails.</p>
        <Button size="sm" onClick={handleSave} isLoading={isSaving} disabled={isSaving || !hasUnsavedChanges}>
          {isSaving ? "Saving specifications…" : "Save all specifications"}
        </Button>
      </div>
    </div>
  );
}
