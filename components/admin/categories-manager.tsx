"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/app/admin/taxonomy-actions";
import type { CategorySummary } from "@/types/catalog";

function slugify(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function CategoriesManager({ categories }: { categories: CategorySummary[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [newCat, setNewCat] = useState({ name: "", slug: "", parentId: "" });
  const [edits, setEdits] = useState<Record<string, { name: string; slug: string; displayOrder: number }>>({});

  function editValue(cat: CategorySummary) {
    return edits[cat.id] ?? { name: cat.name, slug: cat.slug, displayOrder: cat.display_order };
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createCategoryAction({
        name: newCat.name,
        slug: newCat.slug || slugify(newCat.name),
        parentId: newCat.parentId || null,
        displayOrder: categories.length,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNewCat({ name: "", slug: "", parentId: "" });
      router.refresh();
    });
  }

  function handleSave(cat: CategorySummary) {
    const v = editValue(cat);
    startTransition(async () => {
      const result = await updateCategoryAction({
        id: cat.id,
        name: v.name,
        slug: v.slug,
        parentId: cat.parent_id,
        displayOrder: v.displayOrder,
      });
      if (!result.success) setError(result.error);
      else router.refresh();
    });
  }

  function handleDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await deleteCategoryAction(id);
      if (!result.success) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {error ? <Alert variant="danger">{error}</Alert> : null}

      <div className="overflow-x-auto rounded-card border border-surface-border">
        <table aria-label="Product categories" className="w-full min-w-[500px] text-sm">
          <thead className="bg-surface-muted text-left text-xs uppercase text-gray-500">
            <tr>
              <th scope="col" className="p-2">Name</th>
              <th scope="col" className="p-2">Slug</th>
              <th scope="col" className="p-2">Order</th>
              <th scope="col" className="p-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {categories.map((cat) => {
              const v = editValue(cat);
              return (
                <tr key={cat.id}>
                  <td className="p-2">
                    <input
                      aria-label={`Category name: ${cat.name}`}
                      disabled={isPending}
                      value={v.name}
                      onChange={(e) => setEdits((s) => ({ ...s, [cat.id]: { ...v, name: e.target.value } }))}
                      className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      aria-label={`Category slug: ${cat.name}`}
                      disabled={isPending}
                      value={v.slug}
                      onChange={(e) => setEdits((s) => ({ ...s, [cat.id]: { ...v, slug: e.target.value } }))}
                      className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                    />
                  </td>
                  <td className="p-2 w-20">
                    <input
                      type="number"
                      aria-label={`Display order: ${cat.name}`}
                      disabled={isPending}
                      value={v.displayOrder}
                      onChange={(e) => setEdits((s) => ({ ...s, [cat.id]: { ...v, displayOrder: Number(e.target.value) } }))}
                      className="h-10 w-full rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                    />
                  </td>
                  <td className="space-x-2 whitespace-nowrap p-2 text-right">
                    <button type="button" disabled={isPending} onClick={() => handleSave(cat)} className="rounded px-1 py-1 text-xs font-medium text-brand-700 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50">
                      Save
                    </button>
                    {deleteId === cat.id ? (
                      <span className="inline-flex items-center gap-2 rounded-lg bg-rose-50 px-2 py-1.5 text-xs text-rose-900">
                        <span>Delete this category?</span>
                        <button type="button" disabled={isPending} onClick={() => handleDelete(cat.id)} className="font-bold underline underline-offset-2 disabled:opacity-50">Confirm</button>
                        <button type="button" disabled={isPending} onClick={() => setDeleteId(null)} className="font-semibold underline underline-offset-2">Cancel</button>
                      </span>
                    ) : (
                      <button type="button" disabled={isPending} onClick={() => setDeleteId(cat.id)} className="rounded px-1 py-1 text-xs font-medium text-status-danger underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger/40 disabled:cursor-not-allowed disabled:opacity-50">
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form onSubmit={handleCreate} className="cc-form-section space-y-4">
        <div><h3 className="text-base font-bold text-navy-950">Add a category</h3><p className="mt-1 text-sm text-slate-500">Organise products into clear catalogue groups. Choose a parent category when creating a subcategory.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 space-y-1">
          <label htmlFor="new-category-name" className="cc-form-label">Category name</label>
          <input
            id="new-category-name"
            required
            disabled={isPending}
            value={newCat.name}
            onChange={(e) => setNewCat((v) => ({ ...v, name: e.target.value, slug: v.slug || slugify(e.target.value) }))}
            className="cc-form-control"
          />
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor="new-category-slug" className="cc-form-label">URL slug</label>
          <input
            id="new-category-slug"
            disabled={isPending}
            value={newCat.slug}
            onChange={(e) => setNewCat((v) => ({ ...v, slug: e.target.value }))}
            className="h-10 rounded-card border border-surface-border bg-white px-3 text-sm text-navy-900 outline-none transition hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <label htmlFor="new-category-parent" className="cc-form-label">Parent category</label>
          <select
            id="new-category-parent"
            disabled={isPending}
            value={newCat.parentId}
            onChange={(e) => setNewCat((v) => ({ ...v, parentId: e.target.value }))}
            className="cc-form-control"
          >
            <option value="">Top-level category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>
        <Button type="submit" isLoading={isPending} disabled={isPending || !newCat.name.trim()} className="min-h-12 w-full">
          Add category
        </Button>
        </div>
      </form>
    </div>
  );
}
