import Image from "next/image";
import { getPublicStorageUrl } from "@/lib/storage";
import type { SiteMediaItem } from "@/types/catalog";

export function SiteMediaGallery({
  items,
  className = "",
  priority = false,
  sizes = "100vw",
}: {
  items: SiteMediaItem[];
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  if (items.length === 0) return null;

  return (
    <div className={"grid grid-cols-2 gap-2.5 sm:gap-3 " + className}>
      {items.slice(0, 4).map((item, index) => (
        <div
          key={item.id}
          className={"relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 " + (index === 0 ? "col-span-2 aspect-[16/9]" : "aspect-[4/3]")}
        >
          <Image
            src={getPublicStorageUrl("site-media", item.storage_path)}
            alt={item.alt_text}
            fill
            priority={priority && index === 0}
            sizes={sizes}
            className="object-cover transition-transform duration-700 hover:scale-[1.035]"
          />
          {item.title ? (
            <span className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-lg border border-white/20 bg-navy-950/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
              {item.title}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
