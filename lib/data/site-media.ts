import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { PublicPromotion, SiteMediaItem } from "@/types/catalog";
import type { SiteMediaRow } from "@/types/supabase";

export const getSiteMedia = cache(async function getSiteMedia(
  placement: SiteMediaRow["placement"],
  limit = 1,
): Promise<SiteMediaItem[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("site_media")
      .select("id, storage_path, alt_text, title, media_type, mime_type")
      .eq("placement", placement)
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .limit(limit);

    if (error) {
      console.error(`getSiteMedia(${placement}) failed:`, error.message);
      return [];
    }
    return (data ?? []) as SiteMediaItem[];
  } catch (err) {
    console.error(`getSiteMedia(${placement}) failed:`, err instanceof Error ? err.message : String(err));
    return [];
  }
});

export const getActivePromotions = cache(async function getActivePromotions(): Promise<PublicPromotion[]> {
  try {
    const supabase = createClient();
    const now = new Date().toISOString();
    const { data, error } = await (supabase.from("site_promotions") as any)
      .select("id, title, description, cta_label, cta_url, display_order, media:site_media!inner(id, storage_path, alt_text, title, media_type, mime_type)")
      .eq("is_active", true)
      .eq("media.is_active", true)
      .eq("media.placement", "promotions")
      .or(`starts_at.is.null,starts_at.lte.${now}`)
      .or(`ends_at.is.null,ends_at.gt.${now}`)
      .order("display_order", { ascending: true });

    if (error) {
      console.error("getActivePromotions failed:", error.message);
      return [];
    }
    return (data ?? []) as PublicPromotion[];
  } catch (err) {
    console.error("getActivePromotions failed:", err instanceof Error ? err.message : String(err));
    return [];
  }
});
