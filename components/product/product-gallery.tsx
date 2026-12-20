"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { getPublicStorageUrl } from "@/lib/storage";
import { trackInterestEvent } from "@/lib/client/customer-interest-analytics";
import type { ProductImage } from "@/types/catalog";
import { useProductVariant } from "./product-variant-context";

export function ProductGallery({ images, productName, productId, variants = [] }: { images: ProductImage[]; productName: string; productId: string; variants?: Array<{ id: string; name: string }> }) {
  const { selectedVariantId } = useProductVariant();
  const visibleImages = useMemo(() => {
    const productImages = images.filter((image) => image.variant_id === null);
    const selectedVariantImages = selectedVariantId
      ? images.filter((image) => image.variant_id === selectedVariantId)
      : [];
    // Never show another configuration's photos as a fallback. When a
    // selected variant has no dedicated photos, shared product photos remain
    // the only safe fallback.
    if (selectedVariantImages.length > 0) return [...productImages, ...selectedVariantImages];
    if (productImages.length > 0) return productImages;
    return selectedVariantId ? [] : images.filter((image) => image.variant_id === null);
  }, [images, selectedVariantId]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const lightboxRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const active = visibleImages[Math.min(activeIndex, Math.max(visibleImages.length - 1, 0))] ?? null;
  const selectedVariantHasImages = Boolean(selectedVariantId && images.some((image) => image.variant_id === selectedVariantId));
  const selectedVariantName = variants.find((variant) => variant.id === selectedVariantId)?.name ?? "Selected configuration";

  useEffect(() => {
    setActiveIndex(0);
    setIsLightboxOpen(false);
  }, [productId, visibleImages]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsLightboxOpen(false);
        return;
      }
      if (event.key === "ArrowLeft" && visibleImages.length > 1) {
        setActiveIndex((index) => (index - 1 + visibleImages.length) % visibleImages.length);
      }
      if (event.key === "ArrowRight" && visibleImages.length > 1) {
        setActiveIndex((index) => (index + 1) % visibleImages.length);
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        lightboxRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !lightboxRef.current?.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isLightboxOpen, visibleImages.length]);

  function selectImage(index: number) {
    if (index === activeIndex || index < 0 || index >= visibleImages.length) return;
    trackInterestEvent({ name: "product_gallery_opened", productId });
    setActiveIndex(index);
  }

  if (visibleImages.length === 0) {
    return (
      <div
        role="img"
        aria-label={`No product image available for ${productName}`}
        className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-muted text-sm font-medium text-slate-500"
      >
        Product image coming soon
      </div>
    );
  }

  return (
    <>
      <section
        aria-label={`Images of ${productName}`}
        aria-keyshortcuts={visibleImages.length > 1 ? "ArrowLeft ArrowRight" : undefined}
        tabIndex={visibleImages.length > 1 ? 0 : -1}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || visibleImages.length < 2) return;
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            selectImage((activeIndex - 1 + visibleImages.length) % visibleImages.length);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            selectImage((activeIndex + 1) % visibleImages.length);
          }
        }}
        className="min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-4"
      >
        <div className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#f8fafc] sm:rounded-2xl">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(255,255,255,1),rgba(248,250,252,0.35)_76%)]" />
          <button
            type="button"
            onClick={() => setIsLightboxOpen(true)}
            aria-label="Open product image viewer"
            className="absolute inset-0 z-[1] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
          />
          <Image
            key={active!.id}
            src={getPublicStorageUrl("product-images", active!.storage_path)}
            alt={active!.alt_text?.trim() || (active!.variant_id ? productName + " " + selectedVariantName : productName)}
            fill
            priority
            sizes="(max-width: 639px) calc(100vw - 2.5rem), (max-width: 1023px) calc(100vw - 3rem), (max-width: 1279px) 52vw, 600px"
            className="pointer-events-none z-0 object-contain p-6 sm:p-10 lg:p-12"
          />
          <span className="pointer-events-none absolute bottom-3 left-3 z-[2] rounded-full border border-white/80 bg-white/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 shadow-sm opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            Tap or click to enlarge
          </span>
          {selectedVariantId && active!.variant_id === selectedVariantId ? (
            <span className="pointer-events-none absolute left-3 top-3 z-[2] rounded-full bg-navy-950/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {selectedVariantName}
            </span>
          ) : null}
          {visibleImages.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => selectImage((activeIndex - 1 + visibleImages.length) % visibleImages.length)}
                aria-label="Show previous product image"
                className="absolute left-3 top-1/2 z-[3] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white/95 text-xl font-semibold text-slate-800 shadow-lg transition hover:scale-105 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                onClick={() => selectImage((activeIndex + 1) % visibleImages.length)}
                aria-label="Show next product image"
                className="absolute right-3 top-1/2 z-[3] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white/95 text-xl font-semibold text-slate-800 shadow-lg transition hover:scale-105 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <span aria-hidden="true">›</span>
              </button>
              <span className="absolute bottom-3 right-3 z-[3] rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-semibold tabular-nums text-white shadow-sm" aria-live="polite">
                {activeIndex + 1} / {visibleImages.length}
              </span>
            </>
          ) : null}
        </div>

        {selectedVariantId ? (
          <p className="mt-3 text-xs text-slate-500" aria-live="polite">
            {selectedVariantHasImages
              ? "Showing shared product photos and photos for " + selectedVariantName + "."
              : "Showing shared product photos. No separate photos are listed for " + selectedVariantName + "."}
          </p>
        ) : null}

        {visibleImages.length > 1 ? (
          <div className="mt-4 flex gap-3 overflow-x-auto pb-2" role="group" aria-label="Choose product image">
            {visibleImages.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => selectImage(index)}
                aria-label={`Show image ${index + 1} of ${visibleImages.length}`}
                aria-pressed={index === activeIndex}
                className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-1 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:h-24 sm:w-24 ${
                  index === activeIndex ? "border-brand-500 ring-2 ring-brand-100" : "border-surface-border hover:border-brand-300"
                }`}
              >
                <span className="relative block h-full w-full overflow-hidden rounded-lg bg-slate-50">
                  <span className="absolute bottom-1 left-1 z-10 max-w-[calc(100%-0.5rem)] truncate rounded bg-slate-950/75 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white">{image.variant_id ? (variants.find((variant) => variant.id === image.variant_id)?.name ?? "Configuration") : "Product"}</span>
                  <Image
                    src={getPublicStorageUrl("product-images", image.storage_path)}
                    alt=""
                    fill
                    sizes="96px"
                    className="object-contain p-1"
                  />
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {isLightboxOpen ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-slate-950/95 p-3 text-white backdrop-blur-sm sm:p-6"
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Product image viewer for ${productName}`}
          tabIndex={-1}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsLightboxOpen(false);
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{productName}</p>
              <p className="mt-0.5 text-xs text-white/60">Image {activeIndex + 1} of {visibleImages.length}</p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Close image viewer"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-2xl text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              ×
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center py-4">
            <Image
              key={active!.id + "-lightbox"}
              src={getPublicStorageUrl("product-images", active!.storage_path)}
              alt={active!.alt_text?.trim() || (active!.variant_id ? productName + " " + selectedVariantName : productName)}
              fill
              sizes="100vw"
              className="object-contain"
            />
            {visibleImages.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => selectImage((activeIndex - 1 + visibleImages.length) % visibleImages.length)}
                  aria-label="Previous image"
                  className="absolute left-0 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-slate-900/70 text-2xl text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:left-3"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => selectImage((activeIndex + 1) % visibleImages.length)}
                  aria-label="Next image"
                  className="absolute right-0 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-slate-900/70 text-2xl text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-3"
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
          {visibleImages.length > 1 ? (
            <div className="flex shrink-0 justify-center gap-2 overflow-x-auto py-2">
              {visibleImages.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => selectImage(index)}
                  aria-label={`Open image ${index + 1}`}
                  aria-pressed={index === activeIndex}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 bg-white/10 p-1 sm:h-16 sm:w-16 ${
                    index === activeIndex ? "border-white" : "border-white/20 opacity-70 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={getPublicStorageUrl("product-images", image.storage_path)}
                    alt=""
                    fill
                    sizes="64px"
                    className="object-contain p-1"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
