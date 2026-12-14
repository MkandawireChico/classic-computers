"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { getPublicStorageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { registerSiteMediaUploadAction, toggleSiteMediaActiveAction, deleteSiteMediaAction } from "@/app/admin/site-media/actions";
import type { AdminSiteMediaItem, SiteMediaPlacement } from "@/lib/services/admin/site-media";

const PLACEMENTS: { value: SiteMediaPlacement; label: string }[] = [
  { value: "homepage_hero", label: "Homepage hero" },
  { value: "homepage_banner", label: "Homepage banner" },
  { value: "rental_promo", label: "Rental services" },
  { value: "corporate_promo", label: "Corporate enquiries" },
  { value: "repair_promo", label: "Repairs" },
  { value: "student_promo", label: "Student deals" },
  { value: "location", label: "Location and shop" },
  { value: "promotions", label: "Promotions" },
  { value: "store_photo", label: "Store photography" },
  { value: "logo", label: "Main logo" },
  { value: "footer_logo", label: "Footer logo" },
  { value: "other", label: "Other" },
];

function formatSize(bytes: number | null) {
  if (!bytes) return "Size unavailable";
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function SiteMediaManager({ items }: { items: AdminSiteMediaItem[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [placement, setPlacement] = useState<SiteMediaPlacement>("homepage_hero");
  const [altText, setAltText] = useState("");
  const [title, setTitle] = useState("");

  function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;

    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "video/mp4": "mp4",
      "video/webm": "webm",
    };
    const extension = extensions[file.type];
    const isVideo = file.type.startsWith("video/");
    if (!extension) {
      setError("Use JPEG, PNG, WebP, MP4 or WebM files.");
      return;
    }
    if (isVideo && placement !== "promotions") {
      setError("Video uploads are reserved for promotion campaigns. Choose the Promotions placement.");
      return;
    }
    if (!altText.trim()) {
      setError("Add an accessible description before uploading.");
      return;
    }
    if ((!isVideo && file.size > 8 * 1024 * 1024) || (isVideo && file.size > 100 * 1024 * 1024)) {
      setError(isVideo ? "Videos must be 100MB or smaller." : "Images must be 8MB or smaller.");
      return;
    }

    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const storagePath = `${placement}/${crypto.randomUUID()}.${extension}`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage.from("site-media").upload(storagePath, file, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

      if (uploadError) {
        setError("Could not upload media. Check the file format, size and your media permissions.");
        return;
      }

      const result = await registerSiteMediaUploadAction(
        placement,
        storagePath,
        file.type,
        file.size,
        altText,
        title,
      );
      if (!result.success) {
        await supabase.storage.from("site-media").remove([storagePath]);
        setError(result.error);
        return;
      }

      setAltText("");
      setTitle("");
      if (fileRef.current) fileRef.current.value = "";
      setSuccess("Media uploaded successfully.");
      router.refresh();
    });
  }

  function handleToggle(id: string, next: boolean) {
    startTransition(async () => {
      const result = await toggleSiteMediaActiveAction(id, next);
      if (!result.success) setError(result.error);
      else setSuccess(next ? "Media activated." : "Media deactivated.");
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await deleteSiteMediaAction(id);
      if (!result.success) setError(result.error);
      else {
        setSuccess("Media deleted. Any promotion using this file was also removed.");
        setConfirmDeleteId(null);
      }
      router.refresh();
    });
  }

  const byPlacement = PLACEMENTS.map((p) => ({ ...p, items: items.filter((i) => i.placement === p.value) }));

  return (
    <div className="space-y-7">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <form onSubmit={handleUpload} className="cc-form-section max-w-3xl space-y-5">
        <div>
          <h2 className="text-base font-bold text-navy-950">Upload website media</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">Images: JPEG, PNG or WebP up to 8MB. Promotion videos: MP4 or WebM up to 100MB.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Website placement
            <select value={placement} onChange={(e) => setPlacement(e.target.value as SiteMediaPlacement)} className="cc-form-control mt-1.5">
              {PLACEMENTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Media file
            <input ref={fileRef} type="file" accept={placement === "promotions" ? "image/jpeg,image/png,image/webp,video/mp4,video/webm" : "image/jpeg,image/png,image/webp"} required className="cc-form-control mt-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-800" />
          </label>
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Accessible description
          <input value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Describe what the image or video shows" required maxLength={300} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Internal title <span className="font-normal text-slate-400">(optional)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Main store exterior, November campaign" maxLength={120} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-white px-3 py-2.5 text-sm text-navy-950 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2" />
        </label>
        <Button type="submit" isLoading={isPending}>{isPending ? "Uploading media..." : "Upload media"}</Button>
      </form>

      <div className="space-y-8">
        {byPlacement.map(({ value, label, items: placementItems }) => (
          <section key={value} aria-labelledby={`media-${value}`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 id={`media-${value}`} className="text-sm font-bold text-navy-950">{label}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{placementItems.length} file{placementItems.length === 1 ? "" : "s"}</p>
              </div>
              {value === "promotions" ? <Badge variant="info">Campaign assets</Badge> : null}
            </div>
            {placementItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">No media uploaded for this placement.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {placementItems.map((item) => {
                  const url = getPublicStorageUrl("site-media", item.storage_path);
                  return (
                    <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-slate-50 p-2">
                        {item.media_type === "video" ? (
                          <video src={url} controls muted playsInline preload="metadata" aria-label={item.alt_text} className="h-full w-full object-contain" />
                        ) : (
                          <Image src={url} alt={item.alt_text} fill sizes="(max-width: 639px) 100vw, 33vw" className="object-contain" />
                        )}
                      </div>
                      <div className="space-y-3 p-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{item.title || item.alt_text}</p>
                            <p className="mt-1 text-xs text-slate-500">{item.media_type === "video" ? "Video" : "Image"} · {formatSize(item.file_size_bytes)}</p>
                          </div>
                          <button type="button" disabled={isPending} onClick={() => handleToggle(item.id, !item.is_active)} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-50" aria-label={item.is_active ? "Deactivate media" : "Activate media"}>
                            <Badge variant={item.is_active ? "success" : "neutral"}>{item.is_active ? "Active" : "Inactive"}</Badge>
                          </button>
                        </div>
                        <p className="line-clamp-2 text-xs leading-5 text-slate-500">{item.alt_text}</p>
                        {confirmDeleteId === item.id ? (
                          <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-900" role="group" aria-label="Confirm media deletion">
                            <p>Delete this file? Any promotion using the file will also be removed.</p>
                            <div className="flex gap-2">
                              <button type="button" disabled={isPending} onClick={() => handleDelete(item.id)} className="min-h-9 rounded-lg bg-rose-700 px-3 font-bold text-white disabled:opacity-50">Confirm delete</button>
                              <button type="button" disabled={isPending} onClick={() => setConfirmDeleteId(null)} className="min-h-9 rounded-lg border border-rose-200 bg-white px-3 font-semibold">Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <button type="button" disabled={isPending} onClick={() => setConfirmDeleteId(item.id)} className="inline-flex min-h-11 items-center rounded-md px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:opacity-50">Delete media</button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
