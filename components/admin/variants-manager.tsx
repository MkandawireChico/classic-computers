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
import type { AdminProductDetail } from "@/lib/data/admin/products";

export function VariantsManager({ product }: { product: AdminProductDetail }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newVariant, setNewVariant] = useState({ sku: "", name: "", price: product.base_price, salePrice: "", initialQuantity: 0, isDefault: product.variants.length === 0 });
  const [uploadingVariantId, setUploadingVariantId] = useState<string | null>(null);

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
      setNotice("Variant added successfully.");
      setShowNew(false);
      setNewVariant({ sku: "", name: "", price: product.base_price, salePrice: "", initialQuantity: 0, isDefault: false });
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

  return (
    <div aria-busy={isPending} className="space-y-3">
      {error ? <div role="alert"><Alert variant="danger">{error}</Alert></div> : null}
      {notice ? <div role="status" aria-live="polite"><Alert variant="success">{notice}</Alert></div> : null}

      <p className="text-xs leading-5 text-gray-500">The storefront uses the lowest-priced active configuration as the product starting price. Product base price applies only when no active configurations exist.</p>

      {product.variants.length === 0 ? (
        <p role="status" className="text-sm text-gray-500">
          No variants — this product uses its own base price and product-level stock (
          {product.inventory?.quantity_on_hand ?? 0} on hand).
        </p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-surface-border">
          <table aria-label="Product variants" className="w-full min-w-[680px] text-sm">
            <thead className="bg-surface-muted text-left text-xs uppercase text-gray-500">
              <tr>
                <th scope="col" className="p-2">Variant</th>
                <th scope="col" className="p-2">Photos</th>
                <th scope="col" className="p-2">SKU</th>
                <th scope="col" className="p-2">Price</th>
                <th scope="col" className="p-2">Stock</th>
                <th scope="col" className="p-2">Status</th>
                <th scope="col" className="p-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {product.variants.map((v) => (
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
                  <td className="p-2">{v.inventory?.quantity_on_hand ?? "—"}</td>
                  <td className="p-2">
                    <Badge variant={v.status === "active" ? "success" : "neutral"}>{v.status}</Badge>
                  </td>
                  <td className="p-2 space-x-2">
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
                value={newVariant.salePrice}
                onChange={(e) => setNewVariant((v) => ({ ...v, salePrice: e.target.value }))}
                disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border px-3 py-2 text-sm text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="variant-initial-stock" className="block text-sm font-medium text-gray-800">Initial stock</label>
              <input
                id="variant-initial-stock"
                type="number"
                min={0}
                value={newVariant.initialQuantity}
                onChange={(e) => setNewVariant((v) => ({ ...v, initialQuantity: Number(e.target.value) }))}
                disabled={isPending}
                className="min-h-11 w-full rounded-card border border-surface-border px-3 py-2 text-sm text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={isPending}>
              Add variant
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
