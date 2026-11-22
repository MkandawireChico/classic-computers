import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, AuthorizationError } from "@/lib/auth/permissions";
import type { AdminSiteMediaItem, ServiceResult } from "@/lib/services/admin/site-media";

export interface AdminPromotion {
  id: string;
  media_id: string;
  title: string;
  description: string | null;
  cta_label: string | null;
  cta_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  display_order: number;
  is_active: boolean;
  media: Pick<AdminSiteMediaItem, "id" | "storage_path" | "alt_text" | "media_type" | "mime_type" | "is_active">;
}

function fail(error: string): ServiceResult<never> {
  return { success: false, error };
}

async function guard() {
  try {
    await requirePermission("settings.write");
    return null;
  } catch (error) {
    if (error instanceof AuthorizationError) return fail("You don't have permission to manage promotions.");
    throw error;
  }
}

function validDestination(value: string) {
  if (value.includes("\\\\") || /[\\u0000-\\u001F]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function listAdminPromotions(): Promise<AdminPromotion[]> {
  const supabase = createClient();
  const { data, error } = await (supabase.from("site_promotions") as any)
    .select("id, media_id, title, description, cta_label, cta_url, starts_at, ends_at, display_order, is_active, media:site_media!inner(id, storage_path, alt_text, media_type, mime_type, is_active)")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("listAdminPromotions failed:", error.message);
    return [];
  }
  return (data ?? []) as AdminPromotion[];
}

export async function createPromotion(input: {
  mediaId: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  startsAt: string;
  endsAt: string;
  displayOrder: number;
  isActive: boolean;
}): Promise<ServiceResult<{ id: string }>> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;

  const title = input.title.trim();
  const ctaLabel = input.ctaLabel.trim();
  const ctaUrl = input.ctaUrl.trim();
  if (title.length < 2 || title.length > 120) return fail("Promotion title must contain 2 to 120 characters.");
  if (!input.mediaId) return fail("Choose an image or video from Site Media.");
  if ((ctaLabel && !ctaUrl) || (!ctaLabel && ctaUrl)) return fail("Enter both a call-to-action label and destination, or leave both empty.");
  if (ctaLabel.length > 40) return fail("The call-to-action label must be 40 characters or fewer.");
  if (input.description.trim().length > 500) return fail("The promotion description must be 500 characters or fewer.");
  if (!Number.isInteger(input.displayOrder) || input.displayOrder < 0) return fail("Display order must be zero or a positive whole number.");
  if (ctaUrl && !validDestination(ctaUrl)) return fail("Use a local path or a valid HTTP/HTTPS destination.");
  const startsAt = input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if ((startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime()))) return fail("Enter valid campaign dates.");
  if (startsAt && endsAt && endsAt <= startsAt) return fail("The end date must be after the start date.");

  const supabase = createClient();
  const { data: media, error: mediaError } = await (supabase.from("site_media") as any)
    .select("id, placement, is_active")
    .eq("id", input.mediaId)
    .maybeSingle();
  if (mediaError || !media || media.placement !== "promotions" || !media.is_active) {
    return fail("Choose an active promotion asset from Site Media.");
  }

  const { data, error } = await (supabase.from("site_promotions") as any)
    .insert({
      media_id: input.mediaId,
      title,
      description: input.description.trim() || null,
      cta_label: ctaLabel || null,
      cta_url: ctaUrl || null,
      starts_at: startsAt?.toISOString() ?? null,
      ends_at: endsAt?.toISOString() ?? null,
      display_order: Number.isInteger(input.displayOrder) ? input.displayOrder : 0,
      is_active: input.isActive,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createPromotion failed:", error.message);
    return fail("Could not save this promotion.");
  }
  return { success: true, data: { id: data.id } };
}

export async function setPromotionActive(id: string, isActive: boolean): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;
  const supabase = createClient();
  const { error } = await (supabase.from("site_promotions") as any).update({ is_active: isActive }).eq("id", id);
  if (error) return fail("Could not update the promotion.");
  return { success: true, data: undefined };
}

export async function deletePromotion(id: string): Promise<ServiceResult> {
  const guardResult = await guard();
  if (guardResult) return guardResult as ServiceResult<never>;
  const supabase = createClient();
  const { error } = await (supabase.from("site_promotions") as any).delete().eq("id", id);
  if (error) return fail("Could not delete the promotion.");
  return { success: true, data: undefined };
}
