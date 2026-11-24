"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { formatMoney } from "@/lib/format/money";
import { getPublicStorageUrl } from "@/lib/storage";
import { createVariantAction, updateVariantAction, deactivateVariantAction, uploadProductImageAction } from "@/app/admin/products/actions";
import { adjustInventoryAction } from "@/app/admin/inventory/actions";
import type { AdminProductDetail } from "@/lib/data/admin/products";

export function VariantsManager({ product }: { product: AdminProductDetail }) {
  const router = useRouter();
  const newVariantImagesRef = useRef<HTMLInputElement>(null);
  const [newVariantImages, setNewVariantImages] = useState<File[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newVariant, setNewVariant] = useState({ sku: "", name: "", price: product.base_price, salePrice: "", initialQuantity: 0, isDefault: product.variants.length === 0 });
  const [uploadingVariantId, setUploadingVariantId] = useState<string | null>(null);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ sku: "", name: "", price: "", salePrice: "", stock: "" });
  const [stockNote, setStockNote] = useState("Product configuration stock update");
  const [variantSearch, setVariantSearch] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await createVariantAction({
        productId: product.id,
        sku: newVariant.sku,
        name: newVariant.name,
        price: newVariant.price,
        salePrice: newVariant.salePrice ? Number(newVariant.salePrice) : null,
        isDefault: newVariant.isDefault,
        status: "active",
        initialQuantity: newVariant.initialQuantity,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      const selectedImages = [...newVariantImages];
      let uploadedImages = 0;
      const imageFailures: string[] = [];
      for (const file of selectedImages) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
          imageFailures.push(`${file.name}: choose JPEG, PNG or WebP up to 5MB.`);
          continue;
        }
        const formData = new FormData();
        formData.set("productId", product.id);
        formData.set("variantId", result.data.id);
        formData.set("altText", `${product.name} ${newVariant.name}`);
        formData.set("file", file);
        const imageResult = await uploadProductImageAction(formData);
        if (imageResult.success) uploadedImages += 1;
        else imageFailures.push(`${file.name}: ${imageResult.error}`);
      }

      setNotice(
        imageFailures.length
          ? `Variant created. ${uploadedImages} photo(s) uploaded; ${imageFailures.length} photo(s) need attention.`
          : `Variant created successfully${uploadedImages ? ` with ${uploadedImages} photo(s)` : ""}.`,
      );
      if (imageFailures.length) setError(imageFailures.join(" "));
      setShowNew(false);
      setNewVariant({ sku: "", name: "", price: product.base_price, salePrice: "", initialQuantity: 0, isDefault: false });
      setNewVariantImages([]);
      if (newVariantImagesRef.current) newVariantImagesRef.current.value = "";
      router.refresh();
    });
  }

  async function handleVariantImageUpload(variantId: string, files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setNotice(null);
    setUploadingVariantId(variantId);
    const selectedFiles = Array.from(files);
    const failures: string[] = [];
    let uploaded = 0;
    for (const file of selectedFiles) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        failures.push(file.name + ": use JPEG, PNG or WebP up to 5MB.");
        continue;
      }
      const formData = new FormData();
      formData.set("productId", product.id);
      formData.set("variantId", variantId);
      formData.set("altText", product.name + " " + (product.variants.find((item) => item.id === variantId)?.name ?? ""));
      formData.set("file", file);
      const result = await uploadProductImageAction(formData);
      if (result.success) uploaded += 1;
      else failures.push(file.name + ": " + result.error);
    }
    setUploadingVariantId(null);
    if (uploaded) {
      setNotice(`Uploaded ${uploaded} image${uploaded === 1 ? "" : "s"} to this configuration.`);
      router.refresh();
    }
    if (failures.length) setError(failures.join(" "));
  }

  function beginDuplicate(variantId: string) {
    const variant = product.variants.find((item) => item.id === variantId);
    if (!variant) return;
    setError(null);
    setNotice("Configuration copied into the new-variant form. Enter a unique SKU and confirm the stock count. Photos and stock are not copied.");
    setEditingVariantId(null);
    setNewVariant({
      sku: "",
      name: `${variant.name.slice(0, 153).trimEnd()} (copy)`,
      price: variant.price,
      salePrice: variant.sale_price === null ? "" : String(variant.sale_price),
      initialQuantity: 0,
      isDefault: false,
    });
    setNewVariantImages([]);
    if (newVariantImagesRef.current) newVariantImagesRef.current.value = "";
    setShowNew(true);
  }

  function beginEdit(variantId: string) {
    const variant = product.variants.find((item) => item.id === variantId);
    if (!variant) return;
    setError(null);
    setNotice(null);
    setEditingVariantId(variantId);
    setEditDraft({
      sku: variant.sku,
      name: variant.name,
      price: String(variant.price),
      salePrice: variant.sale_price === null ? "" : String(variant.sale_price),
      stock: String(variant.inventory?.quantity_on_hand ?? 0),
    });
  }

  function handleSaveVariant(e: React.FormEvent) {
    e.preventDefault();
    const variant = product.variants.find((item) => item.id === editingVariantId);
    if (!variant) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await updateVariantAction({
        id: variant.id,
        productId: product.id,
        sku: editDraft.sku,
        name: editDraft.name,
        price: Number(editDraft.price),
        salePrice: editDraft.salePrice.trim() ? Number(editDraft.salePrice) : null,
        status: variant.status,
        isDefault: variant.is_default,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Configuration details saved.");
      setEditingVariantId(null);
      router.refresh();
    });
  }

  function handleSaveStock(e: React.FormEvent) {
    e.preventDefault();
    const variant = product.variants.find((item) => item.id === editingVariantId);
    if (!variant?.inventory?.id) {
      setError("No inventory record exists for this configuration.");
      return;
    }
    const target = Number(editDraft.stock);
    const current = variant.inventory.quantity_on_hand;
    if (!Number.isInteger(target) || target < 0) {
      setError("Enter a whole-number stock quantity of zero or more.");
      return;
    }
    const delta = target - current;
    if (delta === 0) {
      setNotice("Stock is already at the entered quantity.");
      return;
    }
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await adjustInventoryAction({
        inventoryId: variant.inventory!.id,
        movementType: "adjustment",
        quantityDelta: delta,
        note: stockNote.trim() || "Variant stock adjustment",
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Stock quantity updated and recorded in the inventory movement ledger.");
      router.refresh();
    });
  }

  function handleDeactivate(id: string) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await deactivateVariantAction(id, product.id);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Variant deactivated.");
      router.refresh();
    });
  }

  function handleMakeDefault(variantId: string) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const v = product.variants.find((x) => x.id === variantId);
      if (!v) return;
      const result = await updateVariantAction({
        id: v.id,
        productId: product.id,
        sku: v.sku,
        name: v.name,
        price: v.price,
        salePrice: v.sale_price,
        status: v.status,
        isDefault: true,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Default variant updated.");
      router.refresh();
    });
  }

  const visibleVariants = product.variants.filter((variant) => {
    const term = variantSearch.trim().toLowerCase();
    return !term || variant.name.toLowerCase().includes(term) || variant.sku.toLowerCase().includes(term);
  });
  const stockCounts = product.variants.reduce(
    (counts, variant) => {
      if (variant.status !== "active") counts.inactive += 1;
      if (variant.inventory) {
        const available = Math.max(0, variant.inventory.quantity_on_hand - variant.inventory.quantity_reserved);
        if (available <= 0) counts.out += 1;
        else if (available <= variant.inventory.low_stock_threshold) counts.low += 1;
      } else {
        counts.missing += 1;
      }
      return counts;
    },
    { low: 0, out: 0, inactive: 0, missing: 0 },
  );

  return (
    <div aria-busy={isPending} className="space-y-3">
      {error ? <div role="alert"><Alert variant="danger">{error}</Alert></div> : null}
      {notice ? <div role="status" aria-live="polite"><Alert variant="success">{notice}</Alert></div> : null}

      <p className="text-xs leading-5 text-gray-500">The storefront uses the lowest-priced active configuration as the product starting price. Stock health below uses available units after reservations and each configuration’s saved reorder threshold.</p>

      {product.variants.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-surface-border bg-white p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Configurations</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-navy-900">{product.variants.length}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-amber-800">Low stock</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-900">{stockCounts.low}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-rose-800">Out of stock</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-rose-900">{stockCounts.out}</p>
          </div>
          <div className="rounded-xl border border-surface-border bg-white p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Inactive / missing stock</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-navy-900">{stockCounts.inactive} / {stockCounts.missing}</p>
          </div>
        </div>
      ) : null}

      {product.variants.length === 0 ? (
        <p role="status" className="text-sm text-gray-500">
          No variants — this product uses its own base price and product-level stock (
          {product.inventory?.quantity_on_hand ?? 0} on hand).
        </p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-surface-border">
          <div className="border-b border-surface-border bg-white p-3">
            <label htmlFor="variant-search" className="sr-only">Find a configuration by name or SKU</label>
            <input id="variant-search" type="search" value={variantSearch} onChange={(event) => setVariantSearch(event.target.value)} placeholder="Find configuration by name or SKU…" className="min-h-10 w-full max-w-sm rounded-lg border border-surface-border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
            <p className="mt-1 text-[11px] text-slate-500">Showing {visibleVariants.length} of {product.variants.length} configurations</p>
          </div>
          <table aria-label="Product variants" className="w-full min-w-[680px] text-sm">
            <thead className="bg-surface-muted text-left text-xs uppercase text-gray-500">
              <tr>
                <th scope="col" className="p-2">Variant</th>
                <th scope="col" className="p-2">Photos</th>
                <th scope="col" className="p-2">SKU</th>
                <th scope="col" className="p-2">Price</th>
                <th scope="col" className="p-2">Stock health</th>
                <th scope="col" className="p-2">Status</th>
                <th scope="col" className="p-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {visibleVariants.map((v) => (
                <tr key={v.id}>
                  <td className="p-2">
                    <div className="font-medium text-navy-900">{v.name}</div>
                    {v.is_default ? <Badge variant="info">Default</Badge> : null}
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {product.images.filter((image) => image.variant_id === v.id).slice(0, 3).map((image) => (
                          <span key={image.id} className="relative h-10 w-10 overflow-hidden rounded-lg border-2 border-white bg-slate-50 ring-1 ring-slate-200">
                            <Image src={getPublicStorageUrl("product-images", image.storage_path)} alt={image.alt_text ?? v.name} fill sizes="40px" className="object-contain p-0.5" />
                          </span>
                        ))}
                      </div>
                      <label className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-surface-border px-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-500">
                        {uploadingVariantId === v.id ? "Uploading…" : "Add photos"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={Boolean(uploadingVariantId) || isPending} className="sr-only" onChange={(event) => { void handleVariantImageUpload(v.id, event.target.files); event.currentTarget.value = ""; }} />
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{product.images.filter((image) => image.variant_id === v.id).length} linked</p>
                  </td>
                  <td className="p-2 text-gray-600">{v.sku}</td>
                  <td className="p-2">
                    {formatMoney(v.sale_price ?? v.price)}
                    {v.sale_price ? <span className="ml-1 text-xs text-gray-400 line-through">{formatMoney(v.price)}</span> : null}
                  </td>
                  <td className="p-2">
                    {v.inventory ? (() => {
                      const available = Math.max(0, v.inventory.quantity_on_hand - v.inventory.quantity_reserved);
                      const threshold = v.inventory.low_stock_threshold;
                      const stockStatus = available <= 0 ? "Out of stock" : available <= threshold ? "Low stock" : "In stock";
                      const stockVariant = available <= 0 ? "danger" : available <= threshold ? "warning" : "success";
                      return (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold tabular-nums text-navy-900">{available} available</span>
                            <Badge variant={stockVariant}>{stockStatus}</Badge>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {v.inventory.quantity_on_hand} on hand · {v.inventory.quantity_reserved} reserved · Alert at {threshold}
                          </p>
                        </div>
                      );
                    })() : <Badge variant="neutral">No inventory record</Badge>}
                  </td>
                  <td className="p-2">
                    <Badge variant={v.status === "active" ? "success" : "neutral"}>{v.status}</Badge>
                  </td>
                  <td className="p-2 space-x-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => beginEdit(v.id)}
                      className="min-h-11 rounded px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => beginDuplicate(v.id)}
                      className="min-h-11 rounded px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Duplicate
                    </button>
                    {!v.is_default ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleMakeDefault(v.id)}
                        className="min-h-11 rounded px-3 text-xs font-semibold text-brand-700 hover:bg-brand-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Make default
                      </button>
                    ) : null}
                    {v.status === "active" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeactivate(v.id)}
                        className="min-h-11 rounded px-3 text-xs font-semibold text-status-danger hover:bg-red-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Deactivate
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingVariantId ? (
        <section aria-labelledby="edit-variant-heading" className="space-y-4 rounded-card border border-brand-200 bg-brand-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="edit-variant-heading" className="text-sm font-semibold text-navy-900">Edit configuration</h3>
              <p className="text-xs text-gray-600">Update the configuration details and record stock changes separately.</p>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditingVariantId(null)} disabled={isPending}>Close</Button>
          </div>
          <form onSubmit={handleSaveVariant} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="edit-variant-name" className="block text-xs font-medium text-gray-700">Configuration name</label>
                <input id="edit-variant-name" required maxLength={160} value={editDraft.name} onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))} disabled={isPending} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-variant-sku" className="block text-xs font-medium text-gray-700">SKU</label>
                <input id="edit-variant-sku" required maxLength={80} value={editDraft.sku} onChange={(e) => setEditDraft((d) => ({ ...d, sku: e.target.value }))} disabled={isPending} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-variant-price" className="block text-xs font-medium text-gray-700">Price (MWK)</label>
                <input id="edit-variant-price" required type="number" min={0} step="1" value={editDraft.price} onChange={(e) => setEditDraft((d) => ({ ...d, price: e.target.value }))} disabled={isPending} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-variant-sale-price" className="block text-xs font-medium text-gray-700">Sale price (optional)</label>
                <input id="edit-variant-sale-price" type="number" min={0} step="1" value={editDraft.salePrice} onChange={(e) => setEditDraft((d) => ({ ...d, salePrice: e.target.value }))} disabled={isPending} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" isLoading={isPending}>Save configuration</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingVariantId(null)} disabled={isPending}>Cancel</Button>
            </div>
          </form>
          <div className="border-t border-surface-border pt-4">
            <form onSubmit={handleSaveStock} className="space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-navy-900">Stock quantity</h4>
                <p className="text-xs text-gray-600">Current stock: {product.variants.find((item) => item.id === editingVariantId)?.inventory?.quantity_on_hand ?? 0}. Enter the new physical count. The difference is posted as an audited adjustment.</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="edit-variant-stock" className="block text-xs font-medium text-gray-700">New quantity on hand</label>
                  <input id="edit-variant-stock" required type="number" min={0} step="1" value={editDraft.stock} onChange={(e) => setEditDraft((d) => ({ ...d, stock: e.target.value }))} disabled={isPending || !product.variants.find((item) => item.id === editingVariantId)?.inventory?.id} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-variant-stock-note" className="block text-xs font-medium text-gray-700">Reason for adjustment</label>
                  <input id="edit-variant-stock-note" required minLength={3} maxLength={500} value={stockNote} onChange={(e) => setStockNote(e.target.value)} disabled={isPending} className="min-h-11 w-full rounded-lg border border-surface-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
                </div>
              </div>
              {!product.variants.find((item) => item.id === editingVariantId)?.inventory?.id ? <p className="text-xs text-status-danger">Inventory record unavailable. Refresh the product before adjusting stock.</p> : null}
              <Button type="submit" size="sm" variant="outline" isLoading={isPending} disabled={!product.variants.find((item) => item.id === editingVariantId)?.inventory?.id}>Save stock adjustment</Button>
            </form>
          </div>
        </section>
      ) : null}

      {showNew ? (
        <form onSubmit={handleCreate} aria-busy={isPending} className="max-w-xl space-y-3 rounded-card border border-surface-border p-4">
          {product.variants.length === 0 && (product.inventory?.quantity_on_hand ?? 0) > 0 ? (
            <Alert variant="warning">
              This product has {product.inventory?.quantity_on_hand} units in product-level stock. That quantity is not automatically assigned to new configurations. Enter the real stock count for this configuration; after variants are added, availability is tracked per configuration.
            </Alert>
          ) : null}
          <p className="text-sm leading-5 text-gray-600">
            Each variant is one complete configuration customers can choose, with its own price and stock. For example, add separate options for 4 GB RAM / 256 GB SSD and 8 GB RAM / 512 GB SSD only when those configurations are available.
          </p>
          <div className="space-y-1">
            <label htmlFor="variant-name" className="block text-sm font-medium text-gray-800">Configuration</label>
            <input
              id="variant-name"
              required
              maxLength={160}
              placeholder="e.g. 8 GB RAM / 512 GB SSD"
              value={newVariant.name}
              onChange={(e) => setNewVariant((v) => ({ ...v, name: e.target.value }))}
              disabled={isPending}
              className="min-h-11 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="variant-sku" className="block text-sm font-medium text-gray-800">Variant SKU</label>
            <input
              id="variant-sku"
              required
              maxLength={80}
              value={newVariant.sku}
              onChange={(e) => setNewVariant((v) => ({ ...v, sku: e.target.value }))}
              disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border bg-white px-3 py-2 text-sm text-navy-900 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="variant-price" className="block text-sm font-medium text-gray-800">Price (MWK)</label>
              <input
                id="variant-price"
                required
                type="number"
                min={0}
                step="1"
                value={newVariant.price}
                onChange={(e) => setNewVariant((v) => ({ ...v, price: Number(e.target.value) }))}
                disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="variant-sale-price" className="block text-sm font-medium text-gray-800">Sale price (optional)</label>
              <input
                id="variant-sale-price"
                type="number"
                min={0}
                step="1"
                value={newVariant.salePrice}
                onChange={(e) => setNewVariant((v) => ({ ...v, salePrice: e.target.value }))}
                disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border px-3 py-2 text-sm text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-500">Leave blank for no discount. A sale price must be lower than the regular price.</p>
            </div>
            <div className="space-y-1">
              <label htmlFor="variant-initial-stock" className="block text-sm font-medium text-gray-800">Initial stock</label>
              <input
                id="variant-initial-stock"
                type="number"
                min={0}
                step="1"
                value={newVariant.initialQuantity}
                onChange={(e) => setNewVariant((v) => ({ ...v, initialQuantity: Number(e.target.value) }))}
                disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border px-3 py-2 text-sm text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="variant-images" className="block text-sm font-medium text-gray-800">Configuration photos (optional)</label>
            <input
              ref={newVariantImagesRef}
              id="variant-images"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isPending}
              onChange={(event) => setNewVariantImages(Array.from(event.target.files ?? []))}
              className="block min-h-11 w-full rounded-card border border-surface-border bg-white p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-muted file:px-3 file:py-2 file:text-xs file:font-semibold"
            />
            <p className="text-xs text-slate-500">JPEG, PNG or WebP. Maximum 5MB per photo. Photos attach to this configuration only.</p>
            {newVariantImages.length ? <p className="text-xs font-medium text-brand-700">{newVariantImages.length} photo(s) selected</p> : null}
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isPending}>
              Add variant{newVariantImages.length ? " and upload photos" : ""}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowNew(false)} disabled={isPending}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => setShowNew(true)}>
          Add variant
        </Button>
      )}
    </div>
  );
}
