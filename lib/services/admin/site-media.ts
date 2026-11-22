import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";

export type SiteMediaPlacement =
  | "logo"
  | "homepage_hero"
  | "homepage_banner"
  | "store_photo"
  | "rental_promo"
  | "corporate_promo"
  | "repair_promo"
  | "location"
  | "promotions"
  | "footer_logo"
  | "other";

export interface AdminSiteMediaItem {
  id: string;
  placement: SiteMediaPlacement;
  storage_path: string;
  alt_text: string;
  title: string | null;
  display_order: number;
  is_active: boolean;
  media_type: "image" | "video";
  mime_type: string | null;
  file_size_bytes: number | null;
}

export async function listAllSiteMedia(): Promise<AdminSiteMediaItem[]> {
  const supabase = createClient();
  const { data, error } = await (supabase.from("site_media") as any)
    .select("id, placement, storage_path, alt_text, title, display_order, is_active, media_type, mime_type, file_size_bytes")
    .order("placement")
    .order("display_order");
  if (error) {
    console.error("listAllSiteMedia failed:", error.message);
    return [];
  }
  return (data ?? []) as AdminSiteMediaItem[];
}

export type ServiceResult<T = undefined> = { success: true; data: T } | { success: false; error: string };
function fail(error: string): ServiceResult<never> {
  return { success: false, error };
}
async function guard() {
  try {
    await requirePermission("settings.write");
    return null;
  } catch (e) {
    if (e instanceof AuthorizationError) return fail("You don't have permission to manage site media.");
    throw e;
  }
}

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const PLACEMENTS = new Set<SiteMediaPlacement>([
  "logo", "homepage_hero", "homepage_banner", "store_photo", "rental_promo",
  "corporate_promo", "repair_promo", "location", "promotions", "footer_logo", "other",
]);

export async function uploadSiteMedia(
  placement: string,
  file: File,
  altText: string,
  title: string,
): Promise<ServiceResult<{ id: string }>> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;

  if (!PLACEMENTS.has(placement as SiteMediaPlacement)) return fail("Choose a valid media placement.");
  const isImage = IMAGE_TYPES.has(file.type);
  const isVideo = VIDEO_TYPES.has(file.type);
  if (!isImage && !isVideo) return fail("Use JPEG, PNG, WebP, MP4 or WebM files.");
  if (isVideo && placement !== "promotions") return fail("Video uploads are currently reserved for promotion campaigns. Use an image for other website placements.");
  if (isImage && file.size > MAX_IMAGE_BYTES) return fail("Images must be 8MB or smaller.");
  if (isVideo && file.size > MAX_VIDEO_BYTES) return fail("Videos must be 100MB or smaller.");
  if (!altText.trim()) return fail("Add a short accessible description for this media.");

  const supabase = createClient();
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
    "video/mp4": "mp4", "video/webm": "webm",
  };
  const path = `${placement}/${crypto.randomUUID()}.${extensions[file.type]}`;

  const { error: uploadError } = await supabase.storage.from("site-media").upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) {
    console.error("uploadSiteMedia storage error:", uploadError.message);
    return fail("Could not upload media. Check the file format and size, then try again.");
  }

  const { data, error } = await (supabase.from("site_media") as any)
    .insert({
      placement,
      storage_path: path,
      alt_text: altText.trim(),
      title: title.trim() || null,
      media_type: isVideo ? "video" : "image",
      mime_type: file.type,
      file_size_bytes: file.size,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    await supabase.storage.from("site-media").remove([path]);
    console.error("uploadSiteMedia metadata error:", error.message);
    return fail("The file uploaded, but its media record could not be saved.");
  }
  return { success: true, data: { id: data.id } };
}

export async function toggleSiteMediaActive(id: string, isActive: boolean): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;

  const supabase = createClient();
  const { error } = await (supabase.from("site_media") as any).update({ is_active: isActive }).eq("id", id);
  if (error) return fail("Could not update media.");
  return { success: true, data: undefined };
}

export async function deleteSiteMedia(id: string): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;

  const supabase = createClient();
  const { data: media } = await (supabase.from("site_media") as any).select("storage_path").eq("id", id).maybeSingle();
  const { error } = await (supabase.from("site_media") as any).delete().eq("id", id);
  if (error) return fail("Could not delete media.");
  if (media?.storage_path) await supabase.storage.from("site-media").remove([media.storage_path]);
  return { success: true, data: undefined };
}
