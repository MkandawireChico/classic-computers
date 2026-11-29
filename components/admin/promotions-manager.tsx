"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPublicStorageUrl } from "@/lib/storage";
import type { AdminSiteMediaItem } from "@/lib/services/admin/site-media";
import type { AdminPromotion } from "@/lib/services/admin/promotions";
import { createPromotionAction, deletePromotionAction, setPromotionActiveAction } from "@/app/admin/promotions/actions";

function formatDate(value: string | null) {
  if (!value) return "No date limit";
  return new Intl.DateTimeFormat("en-MW", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function PromotionsManager({ media, promotions }: { media: AdminSiteMediaItem[]; promotions: AdminPromotion[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const availableMedia = media.filter((item) => item.placement === "promotions" && item.is_active);

  function submit(formData: FormData) {
    for (const field of ["startsAt", "endsAt"]) {
      const value = formData.get(field)?.toString() ?? "";
      if (value) formData.set(field, new Date(value).toISOString());
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await createPromotionAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSuccess("Promotion created. Check its schedule, then activate it when ready.");
      router.refresh();
    });
  }

  function toggle(id: string, active: boolean) {
    startTransition(async () => {
      const result = await setPromotionActiveAction(id, active);
      if (!result.success) setError(result.error);
      else setSuccess(active ? "Promotion activated." : "Promotion paused.");
      router.refresh();
    });
  }

  function remove(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await deletePromotionAction(id);
      if (!result.success) setError(result.error);
      else {
        setSuccess("Promotion deleted. The uploaded media remains in Site Media.");
        setConfirmDeleteId(null);
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Campaign builder</p>
          <h2 className="mt-2 text-xl font-bold text-navy-950">Create a promotion</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Upload its image or video first under Site Media → Promotions. Then select the asset here and schedule the campaign.</p>
        </div>
        {availableMedia.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
            No active promotion media is available. <a href="/admin/site-media" className="cc-text-link">Upload campaign media in Site Media</a>.
          </div>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="cc-form-section grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Promotion media
              <select name="mediaId" required defaultValue="" className="cc-form-control mt-1.5">
                <option value="" disabled>Select an uploaded promotion asset</option>
                {availableMedia.map((item) => <option key={item.id} value={item.id}>{item.title || item.alt_text} · {item.media_type}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Campaign title
              <input name="title" required minLength={2} maxLength={120} placeholder="e.g. Back to School Technology Offers" className="cc-form-control mt-1.5" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Short description
              <textarea name="description" rows={3} maxLength={500} placeholder="Explain the offer or campaign briefly." className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Button label <span className="font-normal text-slate-400">(optional)</span>
              <input name="ctaLabel" maxLength={40} placeholder="Shop the offer" className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Button destination <span className="font-normal text-slate-400">(optional)</span>
              <input name="ctaUrl" placeholder="/shop or https://..." className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Starts at <span className="font-normal text-slate-400">(optional)</span>
              <input name="startsAt" type="datetime-local" className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Ends at <span className="font-normal text-slate-400">(optional)</span>
              <input name="endsAt" type="datetime-local" className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Display order
              <input name="displayOrder" type="number" min={0} defaultValue={0} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 px-3 py-2.5 text-sm" />
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700">
              <input name="isActive" type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              Activate immediately
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" isLoading={pending}>Save promotion</Button>
            </div>
          </form>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-navy-950">Campaigns</h2>
          <p className="mt-1 text-sm text-slate-500">Only active campaigns inside their date window appear on the public website.</p>
        </div>
        {promotions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-500">No promotions have been created yet.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {promotions.map((promotion) => {
              const url = getPublicStorageUrl("site-media", promotion.media.storage_path);
              return (
                <article key={promotion.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="relative aspect-[16/8] bg-slate-100">
                    {promotion.media.media_type === "video" ? (
                      <video src={url} controls muted playsInline preload="metadata" className="h-full w-full object-contain" aria-label={promotion.title} />
                    ) : (
                      <Image src={url} alt={promotion.media.alt_text} fill sizes="(max-width: 1023px) 100vw, 50vw" className="object-cover" />
                    )}
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-bold text-navy-950">{promotion.title}</h3>
                        <p className="mt-1 text-xs text-slate-500">{promotion.media.media_type} campaign asset</p>
                      </div>
                      <Badge variant={promotion.is_active ? "success" : "neutral"}>{promotion.is_active ? "Active" : "Paused"}</Badge>
                    </div>
                    {promotion.description ? <p className="text-sm leading-6 text-slate-600">{promotion.description}</p> : null}
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
                      <p>Starts: {formatDate(promotion.starts_at)}</p>
                      <p>Ends: {formatDate(promotion.ends_at)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                      <button type="button" disabled={pending} onClick={() => toggle(promotion.id, !promotion.is_active)} className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-50">{promotion.is_active ? "Pause campaign" : "Activate campaign"}</button>
                      {confirmDeleteId === promotion.id ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-2 text-xs text-rose-900" role="group" aria-label="Confirm promotion deletion">
                          <span>Delete this campaign? Its media file will remain.</span>
                          <button type="button" disabled={pending} onClick={() => remove(promotion.id)} className="min-h-9 rounded-lg bg-rose-700 px-3 font-bold text-white disabled:opacity-50">Confirm delete</button>
                          <button type="button" disabled={pending} onClick={() => setConfirmDeleteId(null)} className="min-h-9 rounded-lg border border-rose-200 bg-white px-3 font-semibold">Cancel</button>
                        </div>
                      ) : (
                        <button type="button" disabled={pending} onClick={() => setConfirmDeleteId(promotion.id)} className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:opacity-50">Delete campaign</button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
