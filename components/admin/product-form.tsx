"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PRODUCT_TYPES } from "@/schemas/admin/product";
import { createProductAction, updateProductAction } from "@/app/admin/products/actions";
import type { BrandSummary } from "@/types/catalog";
import type { CategorySummary } from "@/types/catalog";

interface ProductFormValues {
  id?: string;
  name: string;
  slug: string;
  sku: string;
  brandId: string | null;
  categoryId: string;
  productType: string;
  condition: string;
  description: string | null;
  basePrice: number;
  salePrice: number | null;
  warrantyText: string | null;
  status: string;
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function ProductForm({
  initial,
  brands,
  categories,
}: {
  initial?: ProductFormValues;
  brands: BrandSummary[];
  categories: CategorySummary[];
}) {
  const router = useRouter();
  const isEdit = Boolean(initial?.id);
  const [values, setValues] = useState<ProductFormValues>(
    initial ?? {
      name: "",
      slug: "",
      sku: "",
      brandId: null,
      categoryId: categories[0]?.id ?? "",
      productType: "laptop",
      condition: "new",
      description: "",
      basePrice: 0,
      salePrice: null,
      warrantyText: "",
      status: "draft",
      isFeatured: false,
      seoTitle: "",
      seoDescription: "",
    },
  );

  useEffect(() => {
    if (initial) {
      setValues(initial);
    }
  }, [initial]);

  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function update<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (values.salePrice !== null && values.salePrice >= values.basePrice) {
      setError("Sale price must be lower than the base price.");
      return;
    }

    startTransition(async () => {
      try {
        const result = isEdit
          ? await updateProductAction({ ...values, id: initial!.id })
          : await createProductAction(values);

        if (!result.success) {
          setError(result.error);
          return;
        }
        if (isEdit) {
          router.refresh();
        } else {
          router.push(`/admin/products/${(result.data as { id: string }).id}`);
        }
      } catch (cause) {
        console.error("Product save failed:", cause);
        setError("The product could not be saved. Check your connection and try again. Your entries are still on this form.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isPending} className="max-w-5xl space-y-6">
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      <div className="space-y-6">
        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
          <div className="border-b border-slate-200 pb-3 sm:col-span-2"><h3 className="text-sm font-bold tracking-wide text-navy-950">Product identity</h3><p className="mt-1 text-xs leading-5 text-slate-500">Set the product name, web address and internal stock reference.</p></div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="product-name" className="text-sm font-medium text-slate-700">Name</label>
          <input
            id="product-name"
            required
            maxLength={160}
            disabled={isPending}
            value={values.name}
            onChange={(e) => {
              update("name", e.target.value);
              if (!slugTouched) update("slug", slugify(e.target.value));
            }}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="product-slug" className="text-sm font-medium text-slate-700">Slug</label>
          <input
            id="product-slug"
            required
            maxLength={180}
            disabled={isPending}
            value={values.slug}
            onChange={(e) => {
              setSlugTouched(true);
              update("slug", e.target.value);
            }}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="product-sku" className="text-sm font-medium text-slate-700">SKU</label>
          <input
            id="product-sku"
            required
            maxLength={80}
            disabled={isPending}
            value={values.sku}
            onChange={(e) => update("sku", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        </section>

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
          <div className="border-b border-slate-200 pb-3 sm:col-span-2"><h3 className="text-sm font-bold tracking-wide text-navy-950">Classification and publishing</h3><p className="mt-1 text-xs leading-5 text-slate-500">Organise the catalogue and control how customers see this listing.</p></div>
        <div className="space-y-1">
          <label htmlFor="product-brand" className="text-sm font-medium text-slate-700">Brand</label>
          <select
            id="product-brand"
            disabled={isPending}
            value={values.brandId ?? ""}
            onChange={(e) => update("brandId", e.target.value || null)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          >
            <option value="">No brand</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="product-category" className="text-sm font-medium text-slate-700">Category</label>
          <select
            id="product-category"
            required
            disabled={isPending}
            value={values.categoryId}
            onChange={(e) => update("categoryId", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="product-type" className="text-sm font-medium text-slate-700">Product type</label>
          <select
            id="product-type"
            disabled={isPending}
            value={values.productType}
            onChange={(e) => update("productType", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          >
            {PRODUCT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="product-condition" className="text-sm font-medium text-slate-700">Condition</label>
          <select
            id="product-condition"
            disabled={isPending}
            value={values.condition}
            onChange={(e) => update("condition", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          >
            <option value="new">New</option>
            <option value="refurbished">Refurbished</option>
            <option value="used">Used</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="product-status" className="text-sm font-medium text-slate-700">Status</label>
          <select
            id="product-status"
            disabled={isPending}
            value={values.status}
            onChange={(e) => update("status", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        </section>

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
          <div className="border-b border-slate-200 pb-3 sm:col-span-2"><h3 className="text-sm font-bold tracking-wide text-navy-950">Pricing</h3><p className="mt-1 text-xs leading-5 text-slate-500">Enter the standard price and an optional promotional price in MWK.</p></div>
        <div className="space-y-1">
          <label htmlFor="product-base-price" className="text-sm font-medium text-slate-700">Base price (MWK)</label>
          <input
            id="product-base-price"
            required
            type="number"
            min={0}
            disabled={isPending}
            value={values.basePrice}
            onChange={(e) => update("basePrice", Number(e.target.value))}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
          <p className="text-xs leading-5 text-slate-500">Used when the product has no active configurations. When active variants exist, the storefront uses the lowest active variant price as the starting price.</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="product-sale-price" className="text-sm font-medium text-slate-700">Sale price (optional)</label>
          <input
            id="product-sale-price"
            type="number"
            min={0}
            disabled={isPending}
            value={values.salePrice ?? ""}
            onChange={(e) => update("salePrice", e.target.value ? Number(e.target.value) : null)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={values.isFeatured}
            onChange={(e) => update("isFeatured", e.target.checked)}
            disabled={isPending}
            className="h-5 w-5 rounded border-surface-border text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          />
          Featured on homepage
        </label>

        </section>

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="border-b border-slate-200 pb-3 sm:col-span-2"><h3 className="text-sm font-bold tracking-wide text-navy-950">Product description and warranty</h3><p className="mt-1 text-xs leading-5 text-slate-500">Give customers useful information about the item, what is included and warranty coverage.</p></div>
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="product-description" className="text-sm font-medium text-slate-700">Description</label>
          <textarea
            id="product-description"
            disabled={isPending}
            rows={4}
            value={values.description ?? ""}
            onChange={(e) => update("description", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="product-warranty" className="text-sm font-medium text-slate-700">Warranty</label>
          <input
            id="product-warranty"
            maxLength={500}
            disabled={isPending}
            value={values.warrantyText ?? ""}
            onChange={(e) => update("warrantyText", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>

        </section>

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
          <div className="border-b border-slate-200 pb-3 sm:col-span-2"><h3 className="text-sm font-bold tracking-wide text-navy-950">Search engine information</h3><p className="mt-1 text-xs leading-5 text-slate-500">Optional metadata used when search engines display this product.</p></div>
        <div className="space-y-1">
          <label htmlFor="product-seo-title" className="text-sm font-medium text-slate-700">SEO title (optional)</label>
          <input
            id="product-seo-title"
            maxLength={200}
            disabled={isPending}
            value={values.seoTitle ?? ""}
            onChange={(e) => update("seoTitle", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="product-seo-description" className="text-sm font-medium text-slate-700">SEO description (optional)</label>
          <input
            id="product-seo-description"
            maxLength={300}
            disabled={isPending}
            value={values.seoDescription ?? ""}
            onChange={(e) => update("seoDescription", e.target.value)}
            className="w-full min-h-11 rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>
        </section>
      </div>

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{isPending ? "Saving product…" : isEdit ? "Ready to update this product?" : "Ready to create this product?"}</p>
          <p className="mt-0.5 text-xs text-slate-500">{isEdit ? "Your changes are saved when you select Save changes." : "After creation, add configurations, specifications and photos."}</p>
        </div>
        <Button type="submit" isLoading={isPending} disabled={isPending}>
          {isPending ? "Saving…" : isEdit ? "Save changes" : "Create product"}
        </Button>
      </div>
      </div>
    </form>
  );
}
